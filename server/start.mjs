import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { mkdir, realpath, stat } from 'node:fs/promises';
import { handleUpdates } from './updates.mjs';
import { resolve, dirname, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openAccounts } from './accounts.mjs';
import { loadCatalog, approvedOrigins, coverPolicy } from './catalog.mjs';

const env=process.env;
const project=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const dbPath=resolve(env.MINIREEL_DB??resolve(project,'data/minireel.sqlite'));
const port=Number(env.PORT??8787);
const bind=env.MINIREEL_BIND??'127.0.0.1';
if(!Number.isInteger(port)||port<1||port>65535)throw new Error('Invalid PORT');
const origin=env.MINIREEL_ORIGIN??('http://127.0.0.1:'+port);
const parsed=new URL(origin);
if(parsed.origin!==origin||(!['https:','http:'].includes(parsed.protocol))||(parsed.protocol==='http:'&&!['127.0.0.1','localhost','[::1]'].includes(parsed.hostname))) throw new Error('Set MINIREEL_ORIGIN to an exact HTTPS origin, or localhost for development');
const dist=await realpath(resolve(project,'dist')).catch(()=>{throw new Error('No dist/ output; build the production frontend first');});
await mkdir(dirname(dbPath),{recursive:true,mode:0o700});
process.umask(0o077);
const accounts=await openAccounts({path:dbPath,origin,trustedProxy:env.MINIREEL_TRUSTED_PROXY,adminUsername:env.MINIREEL_ADMIN_USER,adminPassword:env.MINIREEL_ADMIN_PASSWORD,requireAdmin:true});
delete process.env.MINIREEL_ADMIN_PASSWORD;
const catalogHandler=await loadCatalog({
  coreUrl:env.MINIREEL_CORE_URL,
  coverOrigins:env.MINIREEL_COVER_ORIGINS,
});
const type={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.ico':'image/x-icon','.woff2':'font/woff2'};
const coverOrigins=[...approvedOrigins(coverPolicy(env.MINIREEL_CORE_URL,env.MINIREEL_COVER_ORIGINS))];
const csp=[
  "default-src 'none'", "script-src 'self'", "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com", `img-src 'self' data:${coverOrigins.length?' '+coverOrigins.join(' '):''}`, "connect-src 'self'",
  "media-src 'self'",  "frame-ancestors 'none'",
  "form-action 'self'", "base-uri 'none'", "object-src 'none'",
].join('; ');
const serve=async(req,res)=>{
  res.setHeader('content-security-policy',csp);
  res.setHeader('x-content-type-options','nosniff');
  res.setHeader('referrer-policy','no-referrer');
  res.setHeader('x-frame-options','DENY');
  if(parsed.protocol==='https:')res.setHeader('strict-transport-security','max-age=31536000');
  if(await accounts.handle(req,res))return;
  const u=new URL(req.url,'http://internal.invalid');
  const path=decodeURIComponent(u.pathname);
  const reply=(status,msg)=>{
    res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'});
    res.end(JSON.stringify({ok:false,error:msg}));
  };
  if(path==='/api/update'||path.startsWith('/api/update/')){
    const actor=await accounts.requireSession(req,res);
    if(!actor)return;
    if(actor.role!=='admin')return reply(403,'需要管理员权限');
    if(req.method!=='GET'&&req.headers.origin!==origin)return reply(403,'请求来源不匹配');
    return handleUpdates(req,res,u,reply);
  }
  if(path==='/api/catalog'||path.startsWith('/api/catalog/')){
    if(!await accounts.requireSession(req,res))return;
    if(req.method!=='GET')return reply(405,'不支持的请求方式');
    if(catalogHandler&&await catalogHandler(req,res))return;
    return reply(404,'不存在的接口');
  }
  if(path.startsWith('/api/'))return reply(404,'不存在的接口');
  if(!['GET','HEAD'].includes(req.method))return reply(405,'不支持的请求方式');
  if(path.includes('\\')||path.includes('\0')||path.split('/').some(s=>s.startsWith('.')))return reply(404,'文件不存在');
  let target=resolve(dist,'.'+path);
  if(!target.startsWith(dist+sep)&&target!==dist)return reply(404,'文件不存在');
  if(!extname(target)) target=resolve(dist,'index.html');
  let actual;
  try {actual=await realpath(target);}catch{ return reply(404,'文件不存在'); }
  // Build output is the only served directory. Never serve arbitrary files or media.
  const ext=extname(actual);
  if(!actual.startsWith(dist+sep)||!Object.hasOwn(type,ext))return reply(404,'文件不存在');
  const info=await stat(actual);
  if(!info.isFile())return reply(404,'文件不存在');
  res.writeHead(200,{'content-type':type[ext],'content-length':info.size,'cache-control':path.startsWith('/assets/')?'public,max-age=31536000,immutable':'no-cache'});
  if(req.method==='HEAD')return res.end();
  const file=createReadStream(actual);file.on('error',()=>res.destroy());file.pipe(res);
};
const server=createServer({requestTimeout:30_000,headersTimeout:10_000},(req,res)=>{
  serve(req,res).catch(()=>{
    if(res.headersSent)return res.destroy();
    res.writeHead(500,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'});
    res.end(JSON.stringify({ok:false,error:'服务器暂时不可用'}));
  });
});
server.listen(port,bind,()=>console.log('MiniReel listening on '+bind+':'+port));
for(const sig of ['SIGTERM','SIGINT'])process.once(sig,()=>server.close(()=>{accounts.close();process.exit(0);}));
