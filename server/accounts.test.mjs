import test from 'node:test';
import { createServer } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
import { openAccounts } from './accounts.mjs';

test('invite-only, administrator boundary, private profiles, revocation, real metrics and replay defense',async t=>{
  const d=await mkdtemp(join(tmpdir(),'mr-account-test-'));
  const origin='http://127.0.0.1:8787',path=join(d,'test.sqlite');
  const accounts=await openAccounts({origin,path,adminUsername:'site-admin',adminPassword:'example-long-test-password'});
  const s=createServer(async(req,res)=>{
    if(await accounts.handle(req,res))return;
    const u=await accounts.requireSession(req,res);
    if(u){res.setHeader('content-type','application/json');res.end(JSON.stringify({authorized:true}));}
  });
  t.after(async()=>{
    await new Promise(resolve=>s.close(resolve));
    accounts.close();
    await rm(d,{recursive:true,force:true});
  });
  await new Promise(r=>s.listen(0,'127.0.0.1',r));
  const base='http://127.0.0.1:'+s.address().port;
  let adminCookie='', memberCookie='';
  async function call(path,{method='GET',payload,session='',from=origin}={}){
    const headers={}; if(session)headers.cookie=session;
    if(method!=='GET')headers.origin=from;
    if(payload!==undefined)headers['content-type']='application/json';
    const res=await fetch(base+path,{method,headers,body:payload===undefined?undefined:JSON.stringify(payload)});
    return {status:res.status,data:await res.json(),cookie:res.headers.get('set-cookie')??''};
  }
  const login=(account,password)=>call('/api/auth/login',{method:'POST',payload:{account,password}});
  const edit=(action,p={})=>call('/api/admin/action',{method:'POST',session:adminCookie,payload:{action,...p}});
  const register=(username,inviteCode)=>call('/api/auth/register',{method:'POST',payload:{username,email:username+'@example.test',password:'long-member-password',inviteCode}});
  assert.equal((await call('/api/platform')).data.security.inviteOnly,true);
  assert.equal((await call('/api/catalog/play')).status,401);
  assert.equal((await register('guest','')).status,403);
  assert.equal((await login('missing','bad')).status,401);
  const admin=await login('site-admin','example-long-test-password');
  assert.equal(admin.status,200); assert.ok(/HttpOnly.+SameSite=Strict/.test(admin.cookie));
  assert.equal(admin.data.user.role,'admin');
  assert.equal(admin.data.user.password,undefined);
  adminCookie=admin.cookie.split(';')[0];
  assert.equal((await edit('updateSecurity',{patch:{inviteOnly:false}})).status,400);
  assert.equal((await call('/api/admin/action',{method:'POST',from:'https://unrelated.example',session:adminCookie,payload:{action:'generateInviteCodes'}})).status,403);
  assert.equal((await edit('generateInviteCodes',{count:1,prefix:'FRIENDS',validDays:null})).status,200);
  const inv=(await call('/api/admin',{session:adminCookie})).data.inviteCodes[0];
  assert.match(inv.code,/^FRIENDS-/);
  const race=await Promise.all([register('member-a',inv.code),register('member-b',inv.code)]);
  assert.deepEqual(race.map(x=>x.status).sort(),[200,403]);
  const member=race.find(x=>x.status===200);
  memberCookie=member.cookie.split(';')[0];
  assert.equal((await call('/api/catalog/play',{session:memberCookie})).data.authorized,true);
  assert.equal((await call('/api/admin',{session:memberCookie})).status,403);
  for(const method of ['GET','POST','PUT','DELETE']){
    assert.equal((await call('/api/cinema/comments?dramaId=123',{session:memberCookie,method})).status,404);
  }
  assert.deepEqual((await call('/api/cinema',{session:memberCookie})).data.history,{});
  assert.equal((await call('/api/cinema/progress',{method:'PUT',session:memberCookie,payload:{dramaId:'__proto__',episode:1,progress:.15}})).status,400);
  for(const progress of [.15,.2])assert.equal((await call('/api/cinema/progress',{method:'PUT',session:memberCookie,payload:{dramaId:'show-1',episode:2,progress}})).status,200);
  assert.equal((await call('/api/cinema',{session:memberCookie})).data.history['show-1'].progress,.2);
  assert.deepEqual((await call('/api/cinema',{session:adminCookie})).data.history,{});
  const real=(await call('/api/admin',{session:adminCookie})).data;
  assert.equal(real.metrics.playsToday,1); assert.equal(real.metrics.activeViewers,1); assert.deepEqual(real.metrics.topShows,[{dramaId:'show-1',plays:1}]);
  assert.ok(real.users.every(u=>!Object.hasOwn(u,'passwordHash')&&!Object.hasOwn(u,'salt')));
  assert.equal((await call('/api/cinema/favorite',{method:'PUT',session:memberCookie,payload:{dramaId:'show-1',enabled:true}})).data.favorites[0],'show-1');
  assert.equal((await call('/api/cinema/prefs',{method:'PUT',session:memberCookie,payload:{patch:{theme:'light'}}})).data.prefs.theme,'light');
  assert.equal((await call('/api/cinema/history',{method:'DELETE',session:memberCookie,payload:{dramaId:'show-1'}})).data.history['show-1'],undefined);
  assert.equal((await edit('toggleUserStatus',{userId:member.data.user.id})).status,200);
  assert.equal((await call('/api/catalog/play',{session:memberCookie})).status,401);
  const inspection=new DatabaseSync(path);
  const row=inspection.prepare('SELECT content FROM settings').get().content;
  assert.equal(row.includes('long-member-password'),false);
  assert.equal(inspection.prepare('SELECT token FROM sessions').all().some(x=>adminCookie.includes(x.token)),false);
  inspection.close();
  assert.equal((await call('/api/auth/logout',{method:'POST',session:adminCookie,payload:{}})).status,200);
  assert.equal((await call('/api/admin',{session:adminCookie})).status,401);
});

test('secure cookie rotates, expires and an invite expires on the server clock',async()=>{
  const origin='https://preview.example.invalid';
  let current=Date.UTC(2026,0,5,10);
  const accounts=await openAccounts({path:':memory:',origin,now:()=>current,adminUsername:'admin',adminPassword:'example-test-passphrase'});
  const s=createServer((req,res)=>accounts.handle(req,res));
  await new Promise(r=>s.listen(0,'127.0.0.1',r));
  const addr='http://127.0.0.1:'+s.address().port;
  async function json(path,{payload,cookie}={}){
    const headers={};
    if(cookie)headers.cookie=cookie.split(';')[0];
    if(payload!==undefined)Object.assign(headers,{origin,'content-type':'application/json'});
    return fetch(addr+path,{headers,method:payload!==undefined?'POST':'GET',body:payload===undefined?undefined:JSON.stringify(payload)});
  }
  try {
    const creds={account:'admin',password:'example-test-passphrase'};
    let res=await json('/api/auth/login',{payload:creds});assert.equal(res.status,200);
    const old=res.headers.get('set-cookie');assert.match(old,/; Secure$/);
    res=await json('/api/auth/login',{payload:creds,cookie:old});assert.equal(res.status,200);
    const session=res.headers.get('set-cookie');assert.notEqual(session,old);
    assert.equal((await json('/api/admin',{cookie:old})).status,401);
    res=await json('/api/admin/action',{cookie:session,payload:{action:'generateInviteCodes',validDays:1}});
    assert.equal(res.status,200);
    res=await json('/api/admin',{cookie:session});
    const {inviteCodes}=await res.json();
    current+=2*86400_000;
    res=await json('/api/auth/register',{payload:{username:'newfriend',password:'example-user-password',inviteCode:inviteCodes[0].code}});
    assert.equal(res.status,403);
    current+=13*86400_000;
    assert.equal((await json('/api/admin',{cookie:session})).status,401);
  } finally {await new Promise(r=>s.close(r));accounts.close();}
});
