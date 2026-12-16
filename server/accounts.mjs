import { openDiscussion } from './discussion.mjs';
import { DatabaseSync } from 'node:sqlite';
import { scrypt, randomBytes, randomUUID, createHash, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { isIP } from 'node:net';

const hashSecret = promisify(scrypt);
const SID = 'minireel_session';
const TTL = 14 * 86400_000;
const PREFS = { theme:'dark', autoPlayNext:true, danmakuEnabled:true, dmDensity:"normal", dmDedup:true, dmArea:.5, dmSize:1, dmSpeed:1, dmOpacity:.85, ambientGlow:true, playbackRate:1, quality:'1080P', volume:.78, muted:false };
const BASE_SECURITY = { inviteOnly:true, rateLimitEnabled:true, maxReqPerMin:120, maxConcurrentPerIp:12, whitelistOnly:false };
const blankCinema = () => ({ history:{}, favorites:[], liked:[], prefs:{...PREFS} });
const blank = () => ({ users:[], inviteCodes:[], ipRules:[], security:{...BASE_SECURITY}, logs:[], plays:[], blockedRequests:0 });
const iso = (t=Date.now()) => new Date(t).toISOString();
const digest = (s) => createHash('sha256').update(s).digest('hex');
const normalizeIP = (s) => typeof s==='string' ? s.trim().replace(/^::ffff:(?=\d)/i,'') : '';
const text = (s,max=120) => typeof s==='string' ? s.trim().slice(0,max) : '';
const key = (s) => text(s,120).toLowerCase();
const properId = (s) => typeof s==='string' && /^[a-zA-Z0-9_-]{1,120}$/.test(s) && !Object.hasOwn(Object.prototype,s) && s!=='__proto__';
const int = (x,min,max) => Number.isInteger(x) && x>=min && x<=max;
const publicUser = (u) => { if (!u) return null; const {id,username,nickname,email,role,status,joinedAt,lastActive,watchedEpisodes}=u; return {id,username,nickname,email,role,status,joinedAt,lastActive,watchedEpisodes}; };
const adminUser = (u) => ({...publicUser(u),ip:u.ip,location:'',inviteCodeUsed:u.inviteCodeUsed});
const visitor = (req, trustedProxy) => {
  const socket = normalizeIP(req.socket.remoteAddress);
  if (!trustedProxy || socket!==trustedProxy) return socket;
  const last = typeof req.headers['x-forwarded-for']==='string' ? normalizeIP(req.headers['x-forwarded-for'].split(',').at(-1)) : '';
  return isIP(last) ? last : socket;
};
const cookie = (req) => {
  const raw = (req.headers.cookie ?? '').split(';').map(x=>x.trim()).find(x=>x.startsWith(SID+'='))?.slice(SID.length+1);
  return typeof raw==='string' && /^[\da-f]{64}$/.test(raw) ? raw : '';
};
const validPassword = (password) => typeof password==='string' && password.length>=12 && password.length<=256;
const pw = async (password,salt=randomBytes(16).toString('hex')) => ({salt,passwordHash:(await hashSecret(password,salt,64)).toString('hex')});
const safeMatch = async (supplied,u) => {
  const hash = await pw(supplied,u?.salt ?? '0'.repeat(32));
  return !!u && timingSafeEqual(Buffer.from(hash.passwordHash,'hex'),Buffer.from(u.passwordHash,'hex'));
};
const json = (res,status,data,extra={}) => {
  res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff',...extra});
  res.end(JSON.stringify(data));
};
const err = (status,message) => { throw Object.assign(new Error(message),{status}); };
const body = async (req) => {
  if (req.headers['content-type']?.split(';')[0]?.trim()!=='application/json') err(415,'请求必须为 JSON');
  if (Number(req.headers['content-length'])>16384) err(413,'请求过大');
  const parts=[]; let n=0;
  for await (const chunk of req) { n+=chunk.length; if(n>16384)err(413,'请求过大'); parts.push(chunk); }
  try {
    const obj=JSON.parse(Buffer.concat(parts).toString('utf8'));
    if (!obj || typeof obj!=='object' || Array.isArray(obj)) throw new Error();
    return obj;
  } catch { return err(400,'无效的 JSON'); }
};
export async function openAccounts({path='minireel.sqlite',origin='http://127.0.0.1:8787',trustedProxy='',adminUsername,adminPassword,requireAdmin=false, now=Date.now}={}) {
  origin = new URL(origin).origin;
  const secure = origin.startsWith('https:');
  trustedProxy=normalizeIP(trustedProxy);
  if (trustedProxy && !isIP(trustedProxy)) throw new Error('trustedProxy must be one exact address');
  const db=new DatabaseSync(path);
  db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=4000; CREATE TABLE IF NOT EXISTS settings (id INTEGER PRIMARY KEY CHECK(id=1), content TEXT NOT NULL); CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires INTEGER NOT NULL); CREATE INDEX IF NOT EXISTS sessions_exp ON sessions(expires);');
  db.prepare('INSERT OR IGNORE INTO settings VALUES (1, ?)').run(JSON.stringify(blank()));
  const discussion=openDiscussion(db,err);
  const raw=db.prepare('SELECT content FROM settings WHERE id=1');
  const write=db.prepare('UPDATE settings SET content=? WHERE id=1');
  const get=()=>JSON.parse(raw.get().content);
  const change=(fn)=>{
    db.exec('BEGIN IMMEDIATE');
    try { const s=get(),result=fn(s); write.run(JSON.stringify(s)); db.exec('COMMIT'); return result; } catch(e) { db.exec('ROLLBACK'); throw e; }
  };
  const readSession=db.prepare('SELECT user_id,expires FROM sessions WHERE token=?');
  const eraseSession=db.prepare('DELETE FROM sessions WHERE token=?');
  const eraseUserSessions=db.prepare('DELETE FROM sessions WHERE user_id=?');
  const dropExpired=db.prepare('DELETE FROM sessions WHERE expires<=?');
  const addSession=db.prepare('INSERT INTO sessions VALUES (?,?,?)');
  const log=(s,type,actor,ip,detail,t=now())=>{
    s.logs.unshift({id:randomUUID(),type,actor,ip,detail,time:iso(t)});
    s.logs.length=Math.min(s.logs.length,300);
  };
  const newUser=(props,pass)=>{
    const t=iso(now());
    return {id:randomUUID(),...props,...pass,status:'active',joinedAt:t,lastActive:t,ip:'',watchedEpisodes:0,cinema:blankCinema()};
  };
  if (!get().users.some(u=>u.role==='admin') && (adminUsername || adminPassword)) {
    if (!/^[-\p{L}\p{N}_]{2,40}$/u.test(adminUsername ?? '') || !validPassword(adminPassword)) throw new Error('Bootstrap admin requires a valid username and 12–256 character password');
    const pass=await pw(adminPassword);
    change(s=>{
      if(s.users.some(u=>u.role==='admin'))return;
      if(s.users.some(u=>key(u.username)===key(adminUsername)))throw new Error('Bootstrap admin username is already in use');
      s.users.push(newUser({username:adminUsername,nickname:adminUsername,email:'',role:'admin'},pass));
    });
  }
  if(requireAdmin&&!get().users.some(u=>u.role==='admin')){db.close();throw new Error('First start requires MINIREEL_ADMIN_USER and MINIREEL_ADMIN_PASSWORD');}
  const limits = new Map(), loginLimits = new Map(), concurrent=new Map();
  const limited=(map,k,max,period,t)=>{
    if(map.size>=8192) { for(const [a,v] of map) if(v.reset<=t)map.delete(a); if(map.size>=8192 && !map.has(k))return true; }
    let row=map.get(k);
    if (!row || row.reset<=t) { row={count:0,reset:t+period}; map.set(k,row); }
    return ++row.count>max;
  };
  const sessionCookie=(tok,clear=false)=>SID+'='+tok+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+(clear?0:Math.round(TTL/1000))+(secure?'; Secure':'');
  const makeSession=(res,req,u)=>{
    const t=now(),tok=randomBytes(32).toString('hex');
    const old=cookie(req); if(old)eraseSession.run(digest(old));
    dropExpired.run(t); addSession.run(digest(tok),u.id,t+TTL);
    res.setHeader('set-cookie',sessionCookie(tok));
  };
  const route=/^\/api\/(?:platform(?:\/|$)|auth(?:\/|$)|cinema(?:\/|$)|admin(?:\/|$))/;
  const allowedPrefs=(patch)=>{
    if (!patch || typeof patch!=='object' || Array.isArray(patch))err(400,'无效的观影偏好');
    const out={};
    for (const [k,v] of Object.entries(patch)) {
      if ((['autoPlayNext','danmakuEnabled','dmDedup','ambientGlow','muted'].includes(k) && typeof v==='boolean')
        || (k==='dmDensity' && ['sparse','normal','dense','unlimited'].includes(v))
        || (k==='dmArea' && [.25,.5,.75,1].includes(v))
        || (k==='dmSize' && typeof v==='number' && v>=.7 && v<=1.6)
        || (k==='dmSpeed' && typeof v==='number' && v>=.6 && v<=1.8)
        || (k==='dmOpacity' && typeof v==='number' && v>=.2 && v<=1)
        || (k==='theme' && ['dark','light'].includes(v)) || (k==='quality' && ['4K 臻彩','1080P','720P'].includes(v))
        || (k==='playbackRate' && typeof v==='number' && v>=.25 && v<=3)
        || (k==='volume' && typeof v==='number' && v>=0 && v<=1)) out[k]=v;
      else err(400,'无效的观影偏好');
    }
    return out;
  };
  const ruleState=(s,ip,t)=>s.ipRules.find(r=>r.ip===ip && r.active && (!r.expiresAt || Date.parse(r.expiresAt)>t));
  const metric=(s,t)=>{
    const d=new Date(t); d.setUTCHours(0,0,0,0);
    const today=+d, all=s.plays.filter(p=>p.time>=today);
    const periods=[24,168,720];
    const trends=Object.fromEntries(periods.map(h=>{
      const width=h===24?3*3600000:86400000, floor=(h===24?today:today-(h/24-1)*width);
      const buckets=Array.from({length:h===24?8:h/24},(_,i)=>({time:iso(floor+i*width),plays:0,viewers:0}));
      const perBucket=buckets.map(()=>new Set());
      for(const p of s.plays){const i=Math.floor((p.time-floor)/width);if(buckets[i]){buckets[i].plays++;perBucket[i].add(p.userId);}}
      buckets.forEach((p,i)=>p.viewers=perBucket[i].size);
      return [String(h),buckets];
    }));
    const counts={}; for(const p of all)counts[p.dramaId]=(counts[p.dramaId]??0)+1;
    return {activeViewers:new Set(s.plays.filter(p=>p.last>=t-120000).map(p=>p.userId)).size,playsToday:all.length,registeredUsers:s.users.length,bannedUsers:s.users.filter(u=>u.status==='banned').length,blockedRequests:s.blockedRequests,watchTrend:trends,topShows:Object.entries(counts).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([dramaId,plays])=>({dramaId,plays}))};
  };
  const sortRecent=(x)=>Object.values(x).sort((a,b)=>b.updatedAt-a.updatedAt);
  const adminAction=(s,b,a,ip,t)=>{
    const action=b.action;
    if(action==='toggleUserStatus'||action==='cycleUserRole'||action==='deleteUser') {
      const u=s.users.find(x=>x.id===b.userId);
      if(!u)err(404,'用户不存在');
      if(u.id===a.id||u.role==='admin')err(403,'不可修改管理员账号');
      if(action==='toggleUserStatus'){u.status=u.status==='active'?'banned':'active'; if(u.status==='banned')eraseUserSessions.run(u.id);}
      if(action==='cycleUserRole')u.role=u.role==='user'?'vip':'user';
      if(action==='deleteUser'){discussion.removeUser(u.id);s.users=s.users.filter(x=>x.id!==u.id); s.plays=s.plays.filter(x=>x.userId!==u.id); eraseUserSessions.run(u.id);}
    } else if(action==='updateSecurity') {
      const input=b.patch;
      if(!input||typeof input!=='object'||Array.isArray(input))err(400,'无效的设置');
      for(const [k,v] of Object.entries(input)){
        if((['inviteOnly','rateLimitEnabled','whitelistOnly'].includes(k)&&typeof v==='boolean'&&(k!=='inviteOnly'||v===true))||(k==='maxReqPerMin'&&int(v,20,10000))||(k==='maxConcurrentPerIp'&&int(v,2,64)))s.security[k]=v;
        else err(400,'无效的设置');
      }
      if(s.security.whitelistOnly&&ruleState(s,ip,t)?.mode!=='allow')err(400,'请先将当前地址加入允许名单');
    } else if(action==='generateInviteCodes') {
      const count=b.count??1,days=b.validDays===null?0:(b.validDays??7);
      const prefix=text(b.prefix,12).toUpperCase();
      if(prefix&&!/^[A-Z0-9_-]+$/.test(prefix))err(400,'邀请码前缀无效');
      if(!int(count,1,20)||!int(days,0,365)||s.inviteCodes.length+count>1000)err(400,'邀请码数量或有效期无效');
      for(let i=0;i<count;i++)s.inviteCodes.unshift({id:randomUUID(),code:(prefix?prefix+'-':'')+randomBytes(12).toString('hex').toUpperCase(),status:'unused',createdAt:iso(t),expiresAt:days?iso(t+days*86400_000):'',note:text(b.note,200)});
    } else if(action==='toggleInviteCodeStatus'||action==='deleteInviteCode') {
      const inv=s.inviteCodes.find(x=>x.id===b.codeId); if(!inv)err(404,'邀请码不存在');
      if(action==='deleteInviteCode')s.inviteCodes=s.inviteCodes.filter(x=>x.id!==inv.id);
      else if(inv.status!=='used')inv.status=inv.status==='unused'?'disabled':'unused';
      else err(409,'已使用的邀请码不能重新启用');
    } else if(action==='addIpRule') {
      const ruleIP=normalizeIP(b.ip),days=b.validDays??0;
      if(!isIP(ruleIP)||!['block','ratelimit','allow'].includes(b.mode)||!int(days,0,365)||s.ipRules.length>=1000)err(400,'IP 规则无效');
      if(ruleIP===ip && (b.mode==='block'||(s.security.whitelistOnly&&b.mode!=='allow')))err(400,'不能阻止当前管理员地址');
      if(s.ipRules.some(x=>x.ip===ruleIP))err(409,'该地址已有规则');
      s.ipRules.unshift({id:randomUUID(),ip:ruleIP,mode:b.mode,reason:text(b.reason,200),hits:0,createdAt:iso(t),expiresAt:days?iso(t+days*86400_000):'',active:true});
    } else if(action==='toggleIpRule'||action==='deleteIpRule') {
      const r=s.ipRules.find(x=>x.id===b.ruleId); if(!r)err(404,'IP 规则不存在');
      if(r.ip===ip&&s.security.whitelistOnly&&r.mode==='allow')err(403,'不能撤销当前管理员的允许规则');
      if(r.ip===ip&&action==='toggleIpRule'&&r.mode==='block')err(403,'不能阻止当前管理员地址');
      if(action==='deleteIpRule')s.ipRules=s.ipRules.filter(x=>x.id!==r.id); else r.active=!r.active;
    } else err(400,'不支持的管理操作');
    log(s,'admin',a.nickname,ip,action,t);
  };
  const checkBlock=(s,ip,t)=>{
    const r=ruleState(s,ip,t);
    return {r,disallowed:r?.mode==='block'||(s.security.whitelistOnly&&r?.mode!=='allow')};
  };
  const noteBlocked=(ip,rule,t)=>{
    // Keep bounded work under sustained denial. This is a sampled lower bound.
    if(limited(denyLogLimits,ip,1,1000,t)) return;
    change(s=>{
      s.blockedRequests++;
      if(rule){const current=s.ipRules.find(x=>x.id===rule.id);if(current)current.hits++;}
      log(s,'block','访客',ip,'请求受限',t);
    });
  };
  const denyLogLimits=new Map();
  let authInflight=0;
  const attachIdentity=(req,res,gate,pathname)=>{
    const t=now(),ip=visitor(req,trustedProxy),st=get();
    const {r,disallowed}=checkBlock(st,ip,t);
    if(disallowed){
      noteBlocked(ip,r,t);
      if(pathname==='/api/platform' && req.method==='GET'){
        json(res,200,{ok:true,currentUser:null,security:{inviteOnly:true},isCurrentIpBlocked:true});return null;
      }
      err(403,'当前地址无法访问');
    }
    if((st.security.rateLimitEnabled||r?.mode==='ratelimit')&&limited(limits,ip,r?.mode==='ratelimit'?20:st.security.maxReqPerMin,60000,t)){
      noteBlocked(ip,r,t); err(429,'请求过于频繁，请稍后再试');
    }
    const tok=cookie(req),rec=tok ? readSession.get(digest(tok)) : null;
    const actor=rec?.expires>t ? st.users.find(u=>u.id===rec.user_id&&u.status==='active') : undefined;
    if(gate&&!actor)err(401,'请先登录');
    return {t,ip,st,tok,actor};
  };
  const requireSession = async (req,res)=>{
    try { return publicUser(attachIdentity(req,res,true)?.actor); }
    catch(e){ json(res,e.status??500,{ok:false,error:e.status?e.message:'服务器暂时不可用'}); return null; }
  };
  const handle = async (req,res)=>{
    const pathname=new URL(req.url,'http://local.invalid').pathname;
    if(!route.test(pathname)) return false;
    let inflightIp=null;
    try {
      if(!['GET','PUT','POST','DELETE'].includes(req.method)) err(405,'不支持的请求方式');
      if(req.method!=='GET' && req.headers.origin!==origin)err(403,'请求来源不匹配');
      const identity=attachIdentity(req,res,false,pathname);
      if(!identity)return true;
      const {t,ip,st,tok,actor}=identity;
      const ok=(obj={})=>json(res,200,{ok:true,...obj});
      const method=req.method;
      const max=st.security.maxConcurrentPerIp;
      if((concurrent.get(ip)??0)>=max)err(429,'请求过于频繁，请稍后再试');
      concurrent.set(ip,(concurrent.get(ip)??0)+1);inflightIp=ip;
      if(pathname==='/api/platform'&&method==='GET')
        ok({currentUser:publicUser(actor),security:{inviteOnly:true},isCurrentIpBlocked:false});
      else if(pathname==='/api/auth/logout'&&method==='POST'){
        if(tok)eraseSession.run(digest(tok));res.setHeader('set-cookie',sessionCookie('',true));ok();
      } else if((pathname==='/api/auth/login'||pathname==='/api/auth/register')&&method==='POST'){
        if(limited(loginLimits,ip,12,10*60000,t)||authInflight>=8)err(429,'请稍后再试');
        const input=await body(req);
        const isLogin=pathname==='/api/auth/login';
        const passInput=input.password;
        if(typeof passInput!=='string'||passInput.length>256||passInput.length<1)err(400,'密码无效');
        authInflight++;
        let user;
        try {
          if(isLogin){
            const account=key(input.account);
            const target=st.users.find(u=>account && (key(u.username)===account||key(u.email)===account));
            if(!await safeMatch(passInput,target)||target.status!=='active')err(401,'账号或密码不正确');
            user=change(s=>{
              const u=s.users.find(u=>u.id===target.id&&u.status==='active');
              if(!u)err(401,'账号或密码不正确');
              u.lastActive=iso(t);u.ip=ip;log(s,'login',u.nickname,ip,'登录成功',t);return u;
            });
          } else {
            const username=text(input.username,40), nickname=text(input.nickname,80)||username,email=text(input.email,120);
            const code=text(input.inviteCode,48).toUpperCase();
            if(!/^[-\p{L}\p{N}_]{2,40}$/u.test(username)||!validPassword(passInput)|| (email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)))err(400,'请检查用户名、邮箱和密码；密码至少 12 个字符');
            if(!st.inviteCodes.some(x=>x.code===code&&x.status==='unused'&&(!x.expiresAt||Date.parse(x.expiresAt)>t)))err(403,'需要有效的邀请码');
            const pass=await pw(passInput);
            user=change(s=>{
              const inv=s.inviteCodes.find(x=>x.code===code&&x.status==='unused'&&(!x.expiresAt||Date.parse(x.expiresAt)>now()));
              if(!inv)err(403,'需要有效的邀请码');
              if(s.users.some(u=>key(u.username)===key(username)||(email&&key(u.email)===key(email))))err(409,'用户名或邮箱不可用');
              if(s.users.length>=5000)err(503,'账号数量已达上限');
              const u=newUser({username,nickname,email,role:'user',inviteCodeUsed:inv.id},pass);u.ip=ip;
              s.users.push(u);inv.status='used';inv.usedBy=u.username;inv.usedAt=iso(t);log(s,'register',u.nickname,ip,'注册成功',t);return u;
            });
          }
        } finally { authInflight--; }
        makeSession(res,req,user);ok({user:publicUser(user)});
      } else if(pathname.startsWith('/api/admin')){
        if(!actor)err(401,'请先登录'); if(actor.role!=='admin')err(403,'需要管理员权限');
        if(pathname==='/api/admin'&&method==='GET')ok({users:st.users.map(adminUser),inviteCodes:st.inviteCodes,ipRules:st.ipRules,security:st.security,logs:st.logs,metrics:metric(st,t),visitorIp:ip});
        else if(pathname==='/api/admin/action'&&method==='POST'){
          const input=await body(req);change(s=>{
            const a=s.users.find(x=>x.id===actor.id&&x.status==='active'&&x.role==='admin');if(!a)err(403,'需要管理员权限');
            adminAction(s,input,a,ip,t);
          });ok();
        } else err(404,'不存在的管理接口');
      } else if(pathname.startsWith('/api/cinema')){
        if(!actor)err(401,'请先登录');
        if(pathname==='/api/cinema'&&method==='GET') ok(actor.cinema);
        else {
          const cmd=pathname.slice('/api/cinema/'.length);
          if(!((method==='PUT'&&['progress','favorite','like','prefs'].includes(cmd))||(method==='DELETE'&&cmd==='history')))err(404,'不存在的观影接口');
          const input=await body(req);
          const result=change(s=>{
            const u=s.users.find(x=>x.id===actor.id&&x.status==='active');
            if(!u)err(401,'请先登录');
            const c=u.cinema;
            const dramaId=input.dramaId;
            if(['progress','favorite','like'].includes(cmd) && !properId(dramaId))err(400,'剧集编号无效');
            if(cmd==='prefs')Object.assign(c.prefs,allowedPrefs(input.patch));
            else if(cmd==='history'){
              if(dramaId!==undefined && !properId(dramaId))err(400,'剧集编号无效');
              if(dramaId===undefined)c.history={};else delete c.history[dramaId];
            } else if(cmd==='favorite'||cmd==='like'){
              if(typeof input.enabled!=='boolean')err(400,'状态无效');
              const field=cmd==='favorite'?'favorites':'liked';
              const next=c[field].filter(x=>x!==dramaId);
              if(input.enabled)next.unshift(dramaId);c[field]=next.slice(0,1000);
            } else if(cmd==='progress'){
              const {episode,progress}=input;
              if(!int(episode,1,100000)||typeof progress!=='number'||progress<0||progress>1)err(400,'进度无效');
              c.history[dramaId]={dramaId,episode,progress,updatedAt:t};
              c.history=Object.fromEntries(sortRecent(c.history).slice(0,1000).map(x=>[x.dramaId,x]));
              if(progress>0){
                const existing=s.plays.findLast(p=>p.userId===u.id&&p.dramaId===dramaId&&p.episode===episode&&p.last>=t-30*60000);
                if(existing)existing.last=t;
                else {
                  s.plays=s.plays.filter(p=>p.time>=t-31*86400_000).slice(-9999);
                  s.plays.push({userId:u.id,dramaId,episode,time:t,last:t});
                  u.watchedEpisodes++;
                  log(s,'watch',u.nickname,ip,'开始观看 '+dramaId+' 第 '+episode+' 集',t);
                }
              }
              u.lastActive=iso(t);
            }
            return c;
          });ok(result);
        }
      } else err(404,'不存在的接口');
    } catch(e) {
      if(!e.status)console.error('MiniReel account API internal error:', e.code??e.name);
      json(res,e.status??500,{ok:false,error:e.status?e.message:'服务器暂时不可用'});
    } finally {
      if(inflightIp!==null){ const n=concurrent.get(inflightIp)-1; if(n)concurrent.set(inflightIp,n);else concurrent.delete(inflightIp); }
    }
    return true;
  };
  return {handle,requireSession,close:()=>db.close()};
}
