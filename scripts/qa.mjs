// Disposable, local-only Core contract fixture for the real production entry point.
// Requires an existing production build. Never imports/runs the native Core.
// Supply an approved direct HTTPS clip via MINIREEL_QA_MEDIA_URL; default is an
// intentionally non-resolving placeholder so automated tests never fetch video.
import { createServer } from 'node:http';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { spawn } from 'node:child_process';

const root=fileURLToPath(new URL('..',import.meta.url));
export async function startQa({origin, port, coreClip, coreUrl, trustedLoopbackProxy=false, simulateClock=false}) {
  if(!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin))throw Error('Local QA origin required');
  const cards=[
    {id:'7012345678901234567',title:'回声：午后花园',episodes:3,plays:156,category:'真人·都市',intro:'午后，一座花园的三段回声。'},
    {id:'7012345678901234568',title:'星河夜航',episodes:12,plays:82,category:'漫剧·科幻',intro:'第二部试片，验证跨剧切换与续播。'},
    {id:'7012345678901234569',title:'静水',episodes:1,plays:7,category:'真人·都市',intro:'第三部测试剧。'},
  ];
  const calls=[];
  const core=createServer(async(req,res)=>{
    if(coreClip&&req.url.startsWith('/media/')){
      calls.push(req.url);
      const match=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'');
      const start=Number(match?.[1]||0),end=Math.min(Number(match?.[2]||coreClip.length-1),coreClip.length-1);
      const bytes=coreClip.subarray(start,end+1);
      res.writeHead(match?206:200,{'content-type':'video/mp4','content-length':bytes.length,'accept-ranges':'bytes',
        ...(match?{'content-range':'bytes '+start+'-'+end+'/'+coreClip.length}:{})});
      return res.end(bytes);
    }
    if(req.method!=='POST'||req.url!=='/api/call'){res.writeHead(404);return res.end();}
    let raw='';
    for await(const buf of req){raw+=buf;if(raw.length>8192){res.writeHead(413);return res.end();}}
    let request;
    try{request=JSON.parse(raw);}catch{res.writeHead(400);return res.end();}
    const {action,params={}}=request;
    calls.push(action);
    const page=items=>({items,more:false,next:0});
    let data;
    switch(action){
      case 'detail':
        data={detail:{episodes:Array.from({length:cards.find(c=>c.id===params.id)?.episodes??0},(_,i)=>({index:i+1,vid:String(9101+i)}))}};
        break;
      case 'danmaku':
        data={items:[{offsetMs:150,text:'测试弹幕',color:'#ffffff',privateField:'hidden'}]};
        break;
      case 'home':data={forYou:page(cards)};break;
      case 'foryou':data={page:page(cards)};break;
      case 'rank':data=page(cards.map((x,i)=>({...x,rank:i+1})));break;
      case 'category.options':data={types:[{id:'all',label:'全部'},{id:'human',label:'真人剧'}],boards:[{id:'hot',label:'热门',groups:[{name:'题材',items:[{id:'city',label:'都市'},{id:'scifi',label:'科幻'}]}]}]};break;
      case 'category.list':data=page(cards.filter(x=>(params.type!=='human'||x.category.includes('真人'))&&x.category.includes(({city:'都市',scifi:'科幻'})[params.selected?.['题材']]??'')));break;
      case 'search':data=page(cards.filter(x=>(x.title+x.category).includes(params.q)));break;
      case 'book.multi_detail':data=page(cards.filter(x=>params.ids.includes(x.id)).map(x=>({...x,episodeCount:x.episodes})));break;
      default:res.writeHead(400);return res.end();
    }
    res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({ok:true,data}));
  });
  const dir=await mkdtemp(join(tmpdir(),'minireel-qa-'));
  const account='qa-admin', password=randomBytes(18).toString('hex');
  let child;
  const close=async()=>{
    if(child && child.exitCode===null && !child.signalCode){
      const stopped=once(child,'exit');
      child.kill('SIGTERM');await stopped;
    }
    if(core.listening)await new Promise(r=>core.close(r));
    await rm(dir,{recursive:true,force:true});
  };
  try{
    core.listen(0,'127.0.0.1');await once(core,'listening');
    const env={PORT:String(port),MINIREEL_BIND:'127.0.0.1',MINIREEL_ORIGIN:origin,MINIREEL_DB:join(dir,'qa.sqlite'),
      MINIREEL_ADMIN_USER:account,MINIREEL_ADMIN_PASSWORD:password,MINIREEL_CORE_URL:coreUrl??'http://127.0.0.1:'+core.address().port,
    };
    if(trustedLoopbackProxy)env.MINIREEL_TRUSTED_PROXY='127.0.0.1';
    // Only this disposable child receives a fake clock. No API, cookie, or
    // production-server configuration exists for adjusting time.
    const args=[];
    const clock=join(dir,'now.txt');
    const setTime=async ms=>{
      if(!simulateClock||!Number.isSafeInteger(ms))throw Error('Invalid QA time');
      await writeFile(clock,String(ms));
    };
    if(simulateClock){
      const preload=join(dir,'qa-clock.mjs');
      await setTime(Date.now());
      await writeFile(preload,"import {readFileSync} from 'node:fs'; Date.now=()=>Number(readFileSync(new URL('./now.txt',import.meta.url),'utf8'));");
      args.push('--import',pathToFileURL(preload).href);
    }
    child=spawn(process.execPath,[...args,'server/start.mjs'],{cwd:root,env,stdio:['ignore','pipe','inherit']});
    await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error('QA startup timed out')),10_000);
      timer.unref();
      child.once('error',reject);
      child.once('exit',code=>reject(Error('QA server exited: '+code)));
      child.stdout.once('data',chunk=>{clearTimeout(timer);if(String(chunk).includes('MiniReel listening'))resolve();else reject(Error('Unexpected startup output'));});
    });
    return {account,password,cards,origin,calls,close,child,setTime};
  }catch(err){await close();throw err;}
}
if(import.meta.main){
  const port=Number(process.env.MINIREEL_QA_APP_PORT??3000);
  const origin=process.env.MINIREEL_QA_APP_ORIGIN??('http://127.0.0.1:'+port);
  const instance=await startQa({origin,port,coreUrl:process.env.MINIREEL_CORE_URL});
  console.log('Local QA listening on 127.0.0.1:'+port+' for '+origin+'; disposable /admin login: '+instance.account+' '+instance.password);
  await Promise.race([once(process,'SIGINT'),once(process,'SIGTERM'),once(instance.child,'exit')]);
  await instance.close();
}
