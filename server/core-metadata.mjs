// Narrow metadata-only adapter. No raw RPC, media URLs, user credentials or upstream session tokens are exposed.
const allowed = new Set(['seasons','celebrity.list','comments','comments.replies','related.works','search.hot','suggest','home','foryou','rank','category.options','category.list','search','book.multi_detail']);
const safeToken = /^[A-Za-z0-9_:-]{1,100}$/;
const displayId = /^[\w-]{1,100}$/;
const entityId = /^\d{1,25}$/;
const categoryTypes=new Set(['all','human','comic_series_rank','ai_playlet']);
const defaultRankBoards=new Set(['ranklist_hot_sc','ranklist_hot_play_sc','ranklist_new_rank_sc','ranklist_prestige','ranklist_subscribe','ranklist_hot_search_sc','ranklist_chase_update','ranklist_must_watch','ranklist_followed']);
const list = x=>Array.isArray(x)?x:[];
const obj = x=>x&&typeof x==='object'&&!Array.isArray(x);
const clean = (x,n)=>typeof x==='string'?x.trim().slice(0,n):'';
const error=(code,message)=>Object.assign(new Error(message),{code});
const bad=(detail='参数无效')=>error(400,detail);
const upstream=()=>error(503,'片库数据源暂不可用');
function configURL(value){
  if(!value)return null;
  const u=new URL(value);
  // Cleartext is restricted to literal loopback, with no name resolution.
  const lo=u.hostname==='127.0.0.1'||u.hostname==='[::1]';
  if(u.username||u.password||u.search||u.hash||u.pathname!=='/'||!(u.protocol==='https:'||(u.protocol==='http:'&&lo)))throw new Error('MINIREEL_CORE_URL must be an HTTPS origin or a literal HTTP loopback origin');
  return new URL('/api/call',u);
}
const tokenParam=(qs,k,fallback='')=>{
  const x=qs.get(k);
  if(x==null||x==='')return fallback;
  if(!safeToken.test(x))throw bad();
  return x;
};
const numberParam=(qs,k,fallback,max,min=0)=>{
  const x=qs.get(k);
  if(x==null||x==='')return fallback;
  if(!/^\d{1,6}$/.test(x)||Number(x)<min||Number(x)>max)throw bad();
  return Number(x);
};
const enumParam=(qs,k,fallback,values)=>{
  const x=tokenParam(qs,k,fallback);
  if(!values.has(x))throw bad();
  return x;
};
function filters(qs){
  const source=qs.get('selected');
  if(!source)return {};
  let parsed;
  try{if(source.length>4096)throw Error();parsed=JSON.parse(source);}catch{throw bad();}
  if(!obj(parsed)||Object.keys(parsed).length>12)throw bad();
  const entries=Object.entries(parsed);
  if(entries.some(([k,v])=>!/^[\p{L}\p{N}_ -]{1,45}$/u.test(k)||Object.hasOwn(Object.prototype,k)||k==='__proto__'||typeof v!=='string'||!safeToken.test(v)))throw bad();
  return Object.fromEntries(entries.sort(([a],[b])=>a.localeCompare(b)));
}
export async function readJson(response,cap=768*1024){
  if(!response.ok||!response.headers.get('content-type')?.toLowerCase().includes('application/json')){
    await response.body?.cancel().catch(()=>{});throw upstream();
  }

  if(Number(response.headers.get('content-length'))>cap){await response.body?.cancel().catch(()=>{});throw upstream();}
  const reader=response.body?.getReader();
  if(!reader)throw upstream();
  let n=0;const chunks=[];
  try{
    for(;;){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>cap){await reader.cancel();throw upstream();}chunks.push(value);}
  }finally{reader.releaseLock();}
  const payload=JSON.parse(Buffer.concat(chunks,n).toString('utf8'));
  if(!obj(payload)||payload.ok!==true||!obj(payload.data))throw upstream();
  return payload.data;
}
function options(data) {
  const named=x=>obj(x)&&typeof x.id==='string'&&safeToken.test(x.id)&&clean(x.label,70)?{id:x.id,name:clean(x.label,70)}:null;
  const types=list(data.types).slice(0,16).map(named).filter(Boolean);
  const boards=list(data.boards).slice(0,24).map(x=>{
    const n=named(x);if(!n)return null;
    const groups=list(x.groups).slice(0,12).map(g=>{
      const name=clean(g?.name,45);
      if(!/^[\p{L}\p{N}_ -]{1,45}$/u.test(name)||Object.hasOwn(Object.prototype,name)||name==='__proto__')return null;
      return {id:name,name,options:list(g.items).slice(0,80).map(named).filter(Boolean)};
    }).filter(Boolean);
    return {...n,groups};
  }).filter(Boolean);
  return {types,boards};
}
function safeCursor(v){return typeof v==='string'&&v.length<=512?v:'';}
function bound(map,max){while(map.size>max)map.delete(map.keys().next().value);}
export function createCoreMetadata({coreUrl, normalizeDrama, coverURL, timeoutMs=4500, fetchImpl=fetch}={}){
  const rpcURL=configURL(coreUrl);
  if(!rpcURL)return null;
  const rankBoards=new Set(defaultRankBoards);
  const cache=new Map(), pending=new Map(), feedCursors=new Map(), known=new Map();
  const categoryAliases=[['漫画','漫剧'],['漫剧','漫剧'],['真人','真人剧'],['精品','精品微剧'],['AI','AI剧']];
  const card=(raw,base,board)=>{
    if(!obj(raw)||typeof raw.id!=='string'||!displayId.test(raw.id)||!clean(raw.title,160))return null;
    const cats=clean(raw.category,160);
    const inferred=categoryAliases.find(([needle])=>cats.includes(needle))?.[1];
    const numeric=Number.isInteger(raw.episodes)?raw.episodes:raw.episodeCount;
    const count=Number.isInteger(numeric)&&numeric>0 ? Math.min(numeric,1000) : base?.totalEpisodes;
    if(!count)return null; // no fabricated episode counts
    const plays=Number.isSafeInteger(raw.plays)&&raw.plays>0?raw.plays:base?.playCount;
    const tags=[...new Set(cats.split(/[、，,|·\s]+/u).filter(Boolean))];
    const serial=raw.serialStatus;
    const status=serial==='ongoing'?'更新中':serial==='completed'?'已完结':undefined;
    const trackedCover=coverURL?.(raw.cover);
    const combined=normalizeDrama({
      ...base,id:raw.id,title:clean(raw.title,160),totalEpisodes:count,
      status:status??base?.status,
      rating:Number(raw.rating??raw.score)>0 && Number(raw.rating??raw.score)<=10 ? Number(raw.rating??raw.score) : base?.rating,
      format:inferred??base?.format,
      genres:tags.length?tags:base?.genres,
      tags:[...new Set([...tags,...(base?.tags??[])])],
      synopsis:clean(raw.intro,1600)||base?.synopsis,
      ...(Number.isFinite(plays)?{heatValue:plays,heat:plays>=1e8?(plays/1e8).toFixed(1)+'亿':plays>=1e4?(plays/1e4).toFixed(1)+'万':String(plays)}:{}),
      ...(board?{boards:[board]}:{}),
    });
    if(!combined)return null;
    return {...combined,...(plays!==undefined?{playCount:plays}:{}),genres:combined.tags.slice(0,2),sourceFormatKnown:!!inferred||base?.sourceFormatKnown===true,sourceStatusKnown:!!status||base?.sourceStatusKnown===true,...(trackedCover||base?.coverUrl?{coverUrl:trackedCover??base.coverUrl}:{}),...(Number.isInteger(raw.rank)&&raw.rank>=1&&raw.rank<=10000?{sourceRank:raw.rank}:{})};
  };
  const remember=(d)=>{
    known.delete(d.id);known.set(d.id,{d,until:Date.now()+30*60_000});bound(known,600);
    return d;
  };
  const remembered=(id)=>{
    const x=known.get(id);return x&&x.until>Date.now()?x.d:null;
  };
  const rpc=async(action,params)=>{
    if(!allowed.has(action))throw upstream();
    const response=await fetchImpl(rpcURL,{method:'POST',redirect:'error',credentials:'omit',headers:{'content-type':'application/json','accept':'application/json'},body:JSON.stringify({action,params}),signal:AbortSignal.timeout(timeoutMs)});
    return readJson(response);
  };
  async function cached(action,params,shape,ttl=60_000,namespace=action){
    const key=namespace+':'+JSON.stringify(params);
    const row=cache.get(key);
    if(row&&row.expires>Date.now())return row.value&&{...row.value};
    if(pending.has(key)){const value=await pending.get(key);return value&&{...value};}
    if(pending.size>=6)throw upstream();
    const promise=(async()=>{
      try{
        const result=await shape(await rpc(action,params));
        cache.delete(key);cache.set(key,{value:result,expires:Date.now()+ttl});bound(cache,120);
        return result;
      }catch(e){if(e.code===404)throw e;throw upstream();}
      finally{pending.delete(key);}
    })();
    pending.set(key,promise);const value=await promise;return value&&{...value};
  }
  function page(result,source,offset,prefix,board){
    if(!obj(result)||!Array.isArray(result.items))throw upstream();
    const seen=new Set();
    const dramas=result.items.slice(0,100).map(x=>card(x,remembered(x?.id),board)).filter(d=>{
      if(!d||seen.has(d.id))return false;seen.add(d.id);remember(d);return true;
    }).slice(0,60);
    let next=Number.isInteger(result.next)?result.next:undefined;
    let more=result.more===true&&(next===undefined||(next>offset&&next<=100000));
    if(more&&prefix&&next!==undefined){
      const k=prefix+':'+next;
      feedCursors.set(k,{session:safeCursor(source.session||result.session),cell:safeCursor(source.cell),until:Date.now()+5*60_000});bound(feedCursors,150);
    }
    return {dramas,more,...(more&&next!==undefined?{next}:{})};
  }
  const cursor=(prefix,offset)=>{
    if(offset===0)return {session:'',cell:''};
    const hit=feedCursors.get(prefix+':'+offset);
    if(!hit||hit.until<=Date.now())throw bad('续页已过期，请刷新列表');
    return {session:hit.session,cell:hit.cell};
  };
  async function get(pathname,qs){
    if(pathname==='/api/catalog'){
      return cached('home',{},data=>page(data.forYou,data,0,'feed:16'));
    }
    if(pathname==='/api/catalog/recommendations'){
      const offset=numberParam(qs,'offset',0,100000),channel=enumParam(qs,'channel','16',new Set(['16','36','39'])),prefix='feed:'+channel;
      const filterIds=qs.get('filterIds');
      if(filterIds&&!/^\d{1,25}(,\d{1,25}){0,59}$/.test(filterIds))throw bad();
      const {session,cell}=cursor(prefix,offset);
      return cached('foryou',{channel,offset,cell,session,...(filterIds?{filterIds}:{})},data=>page(data.page,data,offset,prefix));
    }
    if(pathname==='/api/catalog/ranks'){
      const offset=numberParam(qs,'offset',0,100000);
      const alias={hot:'ranklist_hot_play_sc',new:'ranklist_new_rank_sc',recommend:'ranklist_hot_sc'};
      const which=tokenParam(qs,'board','ranklist_hot_play_sc');
      const board=Object.hasOwn(alias,which)?alias[which]:which;
      if(!rankBoards.has(board))throw error(404,'暂不支持所选榜单');
      const prefix='rank:'+board,{session}=cursor(prefix,offset);
      const display = board==='ranklist_new_rank_sc'?'new':'hot';
      return cached('rank',{board,offset,session},data=>page(data,data,offset,prefix,display));
    }
    if(pathname==='/api/catalog/category-options'){
      const type=enumParam(qs,'type','all',categoryTypes);
      const result=await cached('category.options',{type},options,600_000);
      if(type==='all'){
        for(const board of result.boards)if(board.id.startsWith('ranklist_'))rankBoards.add(board.id);
      }
      return result;
    }
    if(pathname==='/api/catalog/category'){
      const type=enumParam(qs,'type','all',categoryTypes),board=tokenParam(qs,'board'),selected=filters(qs),offset=numberParam(qs,'offset',0,100000);
      const prefix='category:'+JSON.stringify([type,board,selected]),{session}=cursor(prefix,offset);
      return cached('category.list',{type,board,selected,offset,session,maxRounds:1},data=>page(data,data,offset,prefix));
    }
    if(pathname==='/api/catalog/creators'){
      const seriesId=qs.get('id');
      if(!entityId.test(seriesId))throw bad();
      return cached('celebrity.list',{listType:'creators',seriesId},data=>{
        if(data.seriesId!==seriesId || data.listType!=='creators')throw upstream();
        const credits=list(data.groups).slice(0,12).map(group=>({
          role:clean(group?.role,32),
          names:[...new Set(list(group?.members).slice(0,32).map(x=>clean(x?.name,60)).filter(Boolean))],
        })).filter(group=>group.role && group.names.length);
        return {credits};
      },300_000);
    }
    if(pathname==='/api/catalog/reviews'){
      const id=qs.get('id'), parent=qs.get('parent'), offset=numberParam(qs,'offset',0,100000);
      if(!entityId.test(id)|| (parent!==null&&!entityId.test(parent)))throw bad();
      const params={...(parent?{seriesId:id,commentId:parent}:{id}),offset,count:20,mode:'auto'};
      return cached(parent?'comments.replies':'comments',params,data=>{
        if(!Array.isArray(data.items))throw upstream();
        const count=n=>Number.isSafeInteger(n)&&n>=0?n:0;
        const reviews=data.items.slice(0,20).filter(x=>obj(x)&&typeof x.id==='string'&&entityId.test(x.id)).map(x=>({
          id:x.id,author:clean(x.user,80),text:clean(x.text,5000),likes:count(x.likes),
          replies:count(x.replyCount),created:count(x.created)*1000,
          rating:count(x.rating)<=10?count(x.rating):0,
        }));
        const next=count(data.next_offset);
        return {reviews,total:count(data.total),...(data.has_more&&next>offset&&next<=100000?{next}:{})};
      },60_000);
    }
    if(pathname==='/api/catalog/seasons'){
      const id=qs.get('id');
      if(!entityId.test(id))throw bad();
      return cached('seasons',{id,quick:true},async data=>{
        if(!Array.isArray(data.items))throw upstream();
        const rows=new Map();
        for(const item of data.items){
          if(typeof item?.id!=='string'||!entityId.test(item.id)||item.id===id||item.current||item.upcoming
            ||item.episodes===0||rows.has(item.id))continue;
          rows.set(item.id,item);
          if(rows.size===60)break;
        }
        // Quick season entries may only identify the season and its episode count.
        const missing=[...rows.values()].filter(x=>!x.title||!x.cover||!(x.episodes>0)).map(x=>x.id);
        while(missing.length){
          const ids=missing.splice(0,20);
          const brief=await rpc('book.multi_detail',{ids}).catch(error=>{
            if(ids.some(id=>!rows.get(id).title||!rows.get(id).episodes))throw error;
            return {items:[]};
          });
          for(const info of list(brief.items)){
            if(!ids.includes(info?.id))continue;
            const row=rows.get(info.id);
            rows.set(info.id,{...info,...row,title:row.title||info.title,cover:row.cover||info.cover});
          }
        }
        const items=[...rows.values()].sort((a,b)=>a.number-b.number);
        const result=page({items},data,0);
        for(const drama of result.dramas){
          const number=rows.get(drama.id).number;
          if(Number.isSafeInteger(number)&&number>0)drama.seasonNumber=number;
        }
        return result;
      },180_000);
    }
    if(pathname==='/api/catalog/related'){
      const id=qs.get('id');
      if(!entityId.test(id))throw bad();
      return cached('related.works',{id},data=>page({items:list(data.series).filter(x=>x?.id!==id&&!x?.upcoming)},data,0),180_000);
    }
    if(pathname==='/api/catalog/suggestions'){
      const q=clean(qs.get('q'),80);
      return cached(q?'suggest':'search.hot',q?{q,limit:10}:{},data=>{
        const words=list(data.items).map(x=>clean(q?x:x?.title,80)).filter(Boolean);
        return {words:[...new Set(words)].slice(0,10)};
      },q?30_000:300_000);
    }
    if(pathname==='/api/catalog/search'){
      const q=clean(qs.get('q'),100), p=numberParam(qs,'page',1,50,1);
      if(!q)return {dramas:[],more:false};
      return cached('search',{q,page:p},data=>{
        const result=page(data,data,p);
        return {...result,...(result.more&&p<50?{next:p+1}:{more:false})};
      },30_000);
    }
    if(pathname==='/api/catalog/library'){
      // Restore private shelf cards outside today's home feed, without invoking detail/play.
      const ids=qs.get('ids')?.split(',')??[];
      if(!ids.length||ids.length>20||!ids.every(id=>entityId.test(id)))throw bad();
      return cached('book.multi_detail',{ids},data=>{
        if(!Array.isArray(data.items))throw upstream();
        const byId=new Map(data.items.map(x=>[x?.id,x]));
        const dramas=ids.map(id=>card(byId.get(id),remembered(id))??remembered(id)).filter(Boolean).map(remember);
        return {dramas};
      },180_000,'shelf');
    }
    if(pathname==='/api/catalog/detail'){
      const id=qs.get('id');
      if(!id||!displayId.test(id))throw bad('剧集编号无效');
      const prior=remembered(id);
      if(!entityId.test(id))return prior?{drama:prior}:null;
      // Current Core's ordinary detail action prefetches first-episode media even in lite mode.
      // The official batch brief endpoint is metadata-only and can safely supplement a previously seen card.
      return cached('book.multi_detail',{ids:[id]},data=>{
        if(!Array.isArray(data.items))throw upstream();
        const item=data.items.find(x=>x?.id===id);
        const latest=remembered(id)??prior;
        const d=card(item,latest)??latest;
        if(!d)return null;
        return {drama:remember(d)};
      },180_000).catch(e=>{if(prior)return {drama:prior};throw e;});
    }
    return undefined;
  }
  return {get};
}
