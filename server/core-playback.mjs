import {pipeline} from 'node:stream/promises';
import {readJson} from './core-metadata.mjs';

// Core HTTP performs on-demand resolution and Range streaming on /media.
// Never follow a URL returned by Core or accept a client-supplied video ID.
export function createCorePlayback(coreUrl) {
  const directories=new Map();
  async function directory(id) {
    const hit=directories.get(id);
    if(hit?.until>Date.now())return hit.promise;
    const promise=fetch(new URL('/api/call',coreUrl),{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),
      headers:{'content-type':'application/json'},
      body:JSON.stringify({action:'detail',params:{id,lite:true}})
    }).then(readJson).then(({detail})=>{
      const episodes=new Map();
      for(const ep of detail.episodes){
        if(Number.isInteger(ep.index)&&typeof ep.vid==='string'&&/^\d{1,25}$/.test(ep.vid))episodes.set(ep.index,ep.vid);
      }
      return episodes;
    });
    directories.set(id,{promise,until:Date.now()+300000});
    if(directories.size>100)directories.delete(directories.keys().next().value);
    try{return await promise;}catch(e){
      if(directories.get(id)?.promise===promise)directories.delete(id);
      throw e;
    }
  }
  return async function serve(req,res,id,episode,op,quality){
    const abort=new AbortController();
    res.once('close',()=>abort.abort());
    res.setHeader('cache-control','private, no-store');
    res.setHeader('cross-origin-resource-policy','same-origin');
    const fail=status=>{
      res.writeHead(status,{'content-type':'application/json'});
      res.end(JSON.stringify({ok:false,error:status===404?'未找到本集':status===416?'播放范围无效':'Core 暂时不可用'}));
    };
    try{
      const vid=(await directory(id)).get(Number(episode));
      if(!vid)return fail(404);
      if(op==='danmaku'){
        const response=await fetch(new URL('/api/call',coreUrl),{
          method:'POST',redirect:'error',headers:{'content-type':'application/json'},
          signal:AbortSignal.any([AbortSignal.timeout(25000),abort.signal]),
          body:JSON.stringify({action:'danmaku',params:{id,vid,all:true}})
        });
        const data=await readJson(response,6*1024*1024);
        const items=data.items.slice(0,10000)
          .filter(x=>typeof x?.text==='string'&&x.text.length<=100&&Number.isFinite(x.offsetMs)&&x.offsetMs>=0)
          .map(({offsetMs,text,color})=>({offsetMs,text,color:/^#[a-f0-9]{6}$/i.test(color)?color:'#FFFFFF'}));
        res.setHeader('content-type','application/json');
        res.end(JSON.stringify({ok:true,items}));
        return;
      }
      if(op==='play'){
        res.setHeader('content-type','application/json');
        res.end(JSON.stringify({ok:true,core:true}));
        return;
      }
      const range=req.headers.range;
      if(range&&!/^bytes=(?:\d{1,16}-\d{0,16}|-\d{1,16})$/.test(range))return fail(416);
      const timer=setTimeout(()=>abort.abort(),30000);
      let upstream;
      try{
        upstream=await fetch(new URL('/media/'+vid+'.mp4?q='+quality+'&online=1',coreUrl),{
          redirect:'error',signal:abort.signal,
          headers:{'accept-encoding':'identity',...(range?{range}:{})}
        });
      }finally{clearTimeout(timer);}
      if(![200,206].includes(upstream.status)||!/^video\/mp4\b/i.test(upstream.headers.get('content-type')||'')){
        await upstream.body?.cancel();
        return fail(upstream.status===416?416:502);
      }
      for(const key of ['content-length','content-range','accept-ranges']){
        const v=upstream.headers.get(key);
        if(v)res.setHeader(key,v);
      }
      res.writeHead(upstream.status,{'content-type':'video/mp4'});
      await pipeline(upstream.body,res);
    }catch{
      if(res.headersSent||res.destroyed)res.destroy();
      else fail(502);
    }
  };
}
