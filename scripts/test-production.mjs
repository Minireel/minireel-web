// Run after pnpm build. Uses the actual static file server, real SQLite sessions
// and a loopback Core contract. No external traffic or video download.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { startQa } from './qa.mjs';

async function setup(t, options={}){
  const probe=createServer();
  probe.listen(0,'127.0.0.1');await once(probe,'listening');
  const port=probe.address().port;
  await new Promise(r=>probe.close(r));
  const origin='http://127.0.0.1:'+port;
  const app=await startQa({port,origin,...options});
  t.after(app.close);
  async function request(path,{cookie='',method='GET',payload,status=200}={}){
    const headers={origin,cookie};
    if(payload)headers['content-type']='application/json';
    const response=await fetch(origin+path,{headers,method,body:payload?JSON.stringify(payload):undefined});
    assert.equal(response.status,status,method+' '+path);
    assert.match(response.headers.get('content-type'),/application\/json/);
    assert.match(response.headers.get('cache-control'),/no-store/);
    const data=await response.json();
    assert.equal(data.ok,status===200);
    const session=response.headers.get('set-cookie');
    return {...data,cookie:session?.split(';')[0],maxAge:Number(session?.match(/Max-Age=(\d+)/)?.[1])};
  }
  return {app,origin,request};
}
test('production entry: private catalog, invitation, account sync, discussion and metrics', {timeout:30000}, async t=>{
  const {app,origin,request}=await setup(t);
  const [a,b,c]=app.cards;
  for(const path of ['/','/admin']){
    const res=await fetch(origin+path);
    assert.equal(res.status,200);
    assert.ok(res.headers.get('content-security-policy').includes("media-src 'self';"));
    const html=await res.text();
    assert.doesNotMatch(html,/qa-admin|午后花园/);
    const script=html.match(/src="(\/assets\/[^"]+\.js)"/)?.[1];
    assert.ok(script);
    assert.equal((await fetch(origin+script)).status,200);
  }
  const comments='/api/cinema/comments?dramaId='+a.id;
  const play='/api/catalog/play?seriesId='+a.id+'&episodeId=';
  for(const path of ['/api/catalog','/api/cinema','/api/admin',play+'1',comments])await request(path,{status:401});
  assert.deepEqual(app.calls,[]);
  const login=(account,password)=>request('/api/auth/login',{method:'POST',payload:{account,password}});
  const admin=(await login(app.account,app.password)).cookie;
  const action=payload=>request('/api/admin/action',{cookie:admin,method:'POST',payload});
  await action({action:'generateInviteCodes',count:2});
  const codes=(await request('/api/admin',{cookie:admin})).inviteCodes;
  const register=(username,inviteCode,status=200)=>request('/api/auth/register',{method:'POST',payload:{username,inviteCode,password:app.password},status});
  const user=await register('小雨',codes[0].code);
  await register('访客',codes[0].code,403);
  const other=(await register('小明',codes[1].code)).cookie;
  let cookie=user.cookie;
  const get=path=>request(path,{cookie});
  await request('/api/admin',{cookie,status:403});
  const home=await get('/api/catalog');
  assert.equal(home.provider,'core');assert.equal(home.dramas.length,3);
  assert.doesNotMatch(JSON.stringify(home),/media\.example/);
  assert.equal((await get('/api/catalog/recommendations')).dramas.length,3);
  assert.equal((await get('/api/catalog/ranks?board=hot')).dramas[0].sourceRank,1);
  assert.equal((await get('/api/catalog/category-options')).boards[0].id,'hot');
  const filters=new URLSearchParams({board:'hot',selected:JSON.stringify({'题材':'scifi'})});
  assert.deepEqual((await get('/api/catalog/category?'+filters)).dramas.map(x=>x.id),[b.id]);
  assert.deepEqual((await get('/api/catalog/search?q=星河')).dramas.map(x=>x.id),[b.id]);
  assert.equal((await get('/api/catalog/detail?id='+c.id)).drama.title,c.title);
  const shelf=await get('/api/catalog/library?ids='+[a.id,c.id].join(','));
  assert.deepEqual(shelf.dramas.map(x=>x.id),[a.id,c.id]);
  assert.equal((await get('/api/catalog/detail?id='+c.id)).drama.title,c.title);
  await request('/api/catalog/library?ids='+Array(21).fill(c.id).join(','),{cookie,status:400});
  for(const ep of [1,2])assert.equal((await get(play+ep)).core,true);
  await request(play+'4',{cookie,status:404});
  await request('/clip.webm',{cookie,status:404});
  assert.deepEqual(new Set(app.calls),new Set(['home','foryou','category.options','category.list','rank','search','book.multi_detail','detail']));
  const update=(path,payload)=>request('/api/cinema/'+path,{cookie,payload,method:'PUT'});
  await update('favorite',{dramaId:a.id,enabled:true});
  await update('like',{dramaId:b.id,enabled:true});
  const prefs={theme:'light',autoPlayNext:false,dmDensity:'dense',dmArea:.25,dmDedup:false,dmSpeed:1.3,dmSize:1.1,dmOpacity:.7,volume:.4,playbackRate:1.25};
  await update('prefs',{patch:prefs});
  for(const [episode,progress] of [[1,.23],[1,.75],[2,.38]])await update('progress',{dramaId:a.id,episode,progress});
  await request('/api/auth/logout',{cookie,method:'POST'});
  await request('/api/cinema',{cookie,status:401});
  cookie=(await login('小雨',app.password)).cookie;
  const state=await get('/api/cinema');
  assert.deepEqual(state.favorites,[a.id]);assert.deepEqual(state.liked,[b.id]);
  assert.equal(state.history[a.id].episode,2);assert.equal(state.history[a.id].progress,.38);
  for(const [k,v] of Object.entries(prefs))assert.equal(state.prefs[k],v);
  assert.deepEqual((await request('/api/cinema',{cookie:other})).favorites,[]);
  const metrics=(await request('/api/admin',{cookie:admin})).metrics;
  assert.equal(metrics.playsToday,2);assert.equal(metrics.registeredUsers,3);assert.equal(metrics.activeViewers,1);
  for(const method of ['GET','POST','PUT','DELETE']){
    await request(comments,{cookie,method,status:404});
  }
  await action({action:'deleteUser',userId:user.user.id});
  await request(comments,{cookie,status:401});
  await request(comments,{cookie:other,status:404});
});

test('viewer journey: invite → browse → 12 episodes → +24h resume → clear → logout → fresh login', {timeout:30000}, async t=>{
  const {app,request}=await setup(t,{simulateClock:true});
  const start=Date.UTC(2026,5,1,12), day=86400000;
  await app.setTime(start);
  const [featured,target]=app.cards;
  const login=(account,password)=>request('/api/auth/login',{method:'POST',payload:{account,password}});
  const admin=(await login(app.account,app.password)).cookie;
  await request('/api/admin/action',{cookie:admin,method:'POST',payload:{action:'generateInviteCodes',count:1}});
  const {inviteCodes:[{code}]}=await request('/api/admin',{cookie:admin});
  const anonymous=async()=>{
    const state=await request('/api/platform');
    assert.equal(state.currentUser,null);assert.equal(state.security.inviteOnly,true);
    for(const url of ['/api/catalog','/api/cinema','/api/admin'])await request(url,{status:401});
  };
  await anonymous();
  const credentials={username:'观众甲',password:app.password};
  await request('/api/auth/register',{method:'POST',payload:credentials,status:403});
  const member=await request('/api/auth/register',{method:'POST',payload:{...credentials,inviteCode:code}});
  assert.equal(member.user.role,'user');
  assert.ok(member.maxAge>day/1000,'client cookie lasts beyond 24 hours');
  const cookie=member.cookie;
  const get=path=>request(path,{cookie});
  const put=(path,payload)=>request(path,{cookie,method:'PUT',payload});
  const watch=async(card,episode,progress)=>{
    const play=await get('/api/catalog/play?seriesId='+card.id+'&episodeId='+episode);
    assert.equal(play.core,true);
    await put('/api/cinema/progress',{dramaId:card.id,episode,progress});
  };
  const recommendations=(await get('/api/catalog')).dramas;
  assert.equal(recommendations[0].id,featured.id);
  await watch(recommendations[0],1,1);await watch(recommendations[0],2,1);
  const selected=new URLSearchParams({board:'hot',type:'all',selected:JSON.stringify({'题材':'scifi'})});
  const {dramas:[category]}=await get('/api/catalog/category?'+selected);
  assert.equal(category.id,target.id);await watch(category,4,.23);
  const ranked=(await get('/api/catalog/ranks?board=hot')).dramas.find(x=>x.id===target.id);
  assert.equal(ranked.sourceRank,2);await watch(ranked,7,.72);
  const {dramas:[found]}=await get('/api/catalog/search?q='+encodeURIComponent(target.title));
  assert.equal(found.id,target.id);
  await put('/api/cinema/favorite',{dramaId:found.id,enabled:true});
  const {drama}=await get('/api/catalog/detail?id='+found.id);
  assert.equal(drama.totalEpisodes,12);
  for(let episode=1;episode<=12;episode++){
    await app.setTime(start+episode*60_000);
    await watch(drama,episode,episode===12?.375:1);
  }
  const last=start+12*60_000;
  await app.setTime(last+day);
  // Reuse the exact original member cookie; no intervening login or token refresh.
  assert.equal((await get('/api/platform')).currentUser.id,member.user.id);
  const mine=await get('/api/cinema');
  assert.deepEqual(mine.favorites,[target.id]);
  assert.deepEqual(mine.history[target.id],{dramaId:target.id,episode:12,progress:.375,updatedAt:last});
  const restored=(await get('/api/catalog/library?ids='+target.id)).dramas[0];
  await watch(restored,mine.history[target.id].episode,.82);
  const resumed=(await get('/api/cinema')).history[target.id];
  assert.equal(resumed.updatedAt-last,day);
  assert.equal(resumed.progress,.82);
  assert.equal(Object.keys((await get('/api/cinema')).history).length,2);
  const cleared=await request('/api/cinema/history',{method:'DELETE',cookie,payload:{}});
  assert.deepEqual(cleared.history,{});assert.deepEqual(cleared.favorites,[target.id]);
  await put('/api/cinema/favorite',{dramaId:target.id,enabled:false});
  assert.deepEqual((await get('/api/cinema')).favorites,[]);
  const logout=await request('/api/auth/logout',{method:'POST',cookie,payload:{}});
  assert.equal(logout.maxAge,0);
  assert.equal((await get('/api/platform')).currentUser,null);
  await request('/api/catalog',{cookie,status:401});
  await anonymous();
  const back=await login(credentials.username,credentials.password);
  assert.equal(back.user.id,member.user.id);assert.notEqual(back.cookie,cookie);
  const persisted=await request('/api/cinema',{cookie:back.cookie});
  assert.deepEqual(persisted.history,{});assert.deepEqual(persisted.favorites,[]);
  await app.setTime(last+16*day);
  await request('/api/cinema',{cookie:back.cookie,status:401});
  t.diagnostic('24h simulated: original cookie accepted; 星河夜航 E12 @ 37.5% → 82%; cleared both histories, unfavorited, logged out, logged back in, and checked eventual expiry.');
});

test('Core playback requires login, resolves episode numbers and preserves ranges',async t=>{
  const {app,origin,request}=await setup(t,{coreClip:Buffer.from('abcdefgh')});
  const query='?seriesId='+app.cards[0].id+'&episodeId=2';
  const stream='/api/catalog/stream'+query;
  await request(stream,{status:401});
  const {cookie}=await request('/api/auth/login',{method:'POST',payload:{account:app.account,password:app.password}});
  await request('/api/catalog/danmaku'+query,{status:401});
  const dm=await request('/api/catalog/danmaku'+query,{cookie});
  assert.deepEqual(dm.items,[{offsetMs:150,text:'测试弹幕',color:'#ffffff'}]);
  await request('/api/catalog/danmaku?seriesId=1&episodeId=NaN',{cookie,status:400});
  assert.equal((await request('/api/catalog/play'+query,{cookie})).core,true);
  const res=await fetch(origin+stream,{headers:{cookie,range:'bytes=2-4'}});
  assert.equal(res.status,206);
  assert.equal(res.headers.get('content-range'),'bytes 2-4/8');
  assert.equal(await res.text(),'cde');
  assert.equal(app.calls.at(-1),'/media/9102.mp4?q=1080p&online=1');
  const hd=await fetch(origin+stream+'&q=720p',{headers:{cookie,range:'bytes=3-5'}});
  assert.equal(hd.status,206);
  assert.equal(await hd.text(),'def');
  assert.equal(app.calls.at(-1),'/media/9102.mp4?q=720p&online=1');
  await request(stream+'&q=invalid',{cookie,status:400});
  assert.equal(app.calls.filter(x=>x==='detail').length,1);
  assert.equal((await fetch(origin+stream+'9',{headers:{cookie}})).status,404);
});
