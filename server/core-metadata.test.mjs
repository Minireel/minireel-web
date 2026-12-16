import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { loadCatalog } from './catalog.mjs';

const ID='7012345678901234567', OTHER='7012345678901234568';
const card={id:ID,title:'授权测试样例',episodes:3,plays:114,category:'真人·都市',intro:'样例说明',cover:'https://images.example.test/a.webp',firstVid:'not-public',mediaUrl:'never-forward'};
async function mock(t,route){
  const calls=[];
  const s=createServer(async(req,res)=>{
    let body='';for await(const x of req)body+=x;
    const data=body?JSON.parse(body):null;
    calls.push({data,path:req.url,headers:req.headers});
    const o=route(data,calls.length);
    res.writeHead(o.status??200,{'content-type':'application/json',...o.headers});
    res.end(typeof o.body==='string'?o.body:JSON.stringify(o.body));
  });
  await new Promise(r=>s.listen(0,'127.0.0.1',r));
  t.after(()=>new Promise(r=>s.close(r)));
  return {calls,coreUrl:'http://127.0.0.1:'+s.address().port};
}
const rpc=(data)=>({body:{ok:true,data}});
const call=async(handle,url,method='GET')=>{
  let status,data;
  const handled=await handle({url,method,headers:{cookie:'untrusted-app-credentials',authorization:'Bearer not-forwarded'}},{writeHead(code){status=code},end(x){data=JSON.parse(x)}});
  return {handled,status,data};
};

test('seasons returns other playable seasons in order, enriching quick rows only once',async t=>{
  const {calls,coreUrl}=await mock(t,x=>x.action==='seasons'?rpc({items:[
    {...card,current:true,number:2},
    {...card,id:OTHER,number:3,title:'第三季'},
    {id:'101',number:1,episodes:12},
    {id:'101',number:1,episodes:12},
    {id:'102',number:4,episodes:0},
    {id:'103',number:5,upcoming:true},
  ]}):rpc({items:[{...card,id:'101',title:'第一季'}]}));
  const handle=await loadCatalog({coreUrl,coverOrigins:'https://images.example.test'});
  const path='/api/catalog/seasons?id='+ID;
  assert.equal((await call(handle,'/api/catalog/seasons?id=bad')).status,400);
  const {data}=await call(handle,path);
  assert.deepEqual(data.dramas.map(d=>[d.id,d.title,d.seasonNumber,d.totalEpisodes]),
    [['101','第一季',1,12],[OTHER,'第三季',3,3]]);
  assert.doesNotMatch(JSON.stringify(data),/never-forward|not-public/);
  assert.deepEqual((await call(handle,path)).data,data);
  assert.deepEqual(calls.map(x=>x.data),[
    {action:'seasons',params:{id:ID,quick:true}},
    {action:'book.multi_detail',params:{ids:['101']}},
  ]);
});

test('official metadata shapes, stable pagination, trusted image allowlist, no Core playback',async t=>{
  const {calls,coreUrl}=await mock(t,(x)=>{
    switch(x.action){
    case 'home':return rpc({continue:[{secretAccountHistory:true}],forYou:{items:[card],more:true,next:20,session:'page-session'},cell:'recommend-cell',session:'raw-session'});
    case 'foryou':return rpc({page:{items:[{...card,id:OTHER,title:'另一个样例',cover:'https://unlisted.example.test/ref',episodes:2}],next:40,more:false},cell:'new-cell',session:'new-session'});
    case 'rank':return rpc({items:[{...card,rank:1}],next:0,more:false,session:''});
    case 'category.options':return rpc({types:[{id:'all',label:'全部'}],boards:[{id:'hot',label:'热门',groups:[{name:'题材',items:[{id:'genre1',label:'都市'}]}]}]});
    case 'category.list':return rpc({items:[card],next:0,more:false,session:''});
    case 'search':return rpc({items:[card],total:1,more:true,page:1});
    case 'book.multi_detail':return rpc({requestedIds:x.params.ids,total:1,items:[{id:ID,title:card.title,episodeCount:3,intro:'更多资料',cover:card.cover}]});
    default: return {status:400,body:{ok:false,error:'unexpected'}};
    }
  });
  const handle=await loadCatalog({coreUrl,coverOrigins:'https://images.example.test'});
  const home=await call(handle,'/api/catalog?accountId=unsafe');
  assert.equal(home.data.provider,'core');assert.equal(home.data.next,20);assert.equal(home.data.dramas[0].coverUrl,card.cover);
  assert.doesNotMatch(JSON.stringify(home.data),/raw-session|secretAccountHistory|never-forward|not-public|clip.mp4/);
  const cached=await call(handle,'/api/catalog');assert.deepEqual(cached.data.dramas,home.data.dramas);
  assert.equal(calls.filter(x=>x.data.action==='home').length,1);
  const next=await call(handle,'/api/catalog/recommendations?offset=20&session=must-not-be-forwarded');
  assert.equal(next.data.dramas[0].id,OTHER);assert.equal(next.data.dramas[0].coverUrl,undefined);
  assert.deepEqual(calls.at(-1).data.params,{channel:'16',offset:20,cell:'recommend-cell',session:'raw-session'});
  assert.equal((await call(handle,'/api/catalog/recommendations?offset=128')).status,400);
  const filterIds=OTHER+','+ID;
  await call(handle,'/api/catalog/recommendations?offset=20&filterIds='+filterIds);
  assert.deepEqual(calls.at(-1).data.params,{channel:'16',offset:20,cell:'recommend-cell',session:'raw-session',filterIds});
  await call(handle,'/api/catalog/recommendations?offset=0&filterIds='+filterIds);
  assert.deepEqual(calls.at(-1).data.params,{channel:'16',offset:0,cell:'',session:'',filterIds});
  assert.equal((await call(handle,'/api/catalog/recommendations?filterIds=bad')).status,400);
  assert.equal((await call(handle,'/api/catalog/ranks?board=hot')).data.dramas[0].sourceRank,1);
  assert.equal((await call(handle,'/api/catalog/ranks?board=rating')).status,404);
  const opts=await call(handle,'/api/catalog/category-options?type=all');
  assert.deepEqual(opts.data.boards[0].groups[0],{id:'题材',name:'题材',options:[{id:'genre1',name:'都市'}]});
  await call(handle,'/api/catalog/category?type=all&board=hot&selected='+encodeURIComponent(JSON.stringify({'题材':'genre1'})));
  assert.deepEqual(calls.at(-1).data.params,{type:'all',board:'hot',selected:{'题材':'genre1'},offset:0,session:'',maxRounds:1});
  assert.equal((await call(handle,'/api/catalog/search?q=测试&page=1')).data.next,2);
  const metadataOnly=await loadCatalog({coreUrl,coverOrigins:'https://images.example.test'});
  const detail=await call(metadataOnly,'/api/catalog/detail?id='+ID);
  assert.equal(detail.data.drama.synopsis,'更多资料');
  assert.equal(calls.at(-1).data.action,'book.multi_detail');
  for(let i=0;i<2;i++)assert.equal((await call(metadataOnly,'/api/catalog/detail?id=99999')).status,404);
  const countBefore=calls.length;
  assert.equal((await call(handle,'/api/catalog/core.set_options')).handled,false);
  assert.equal(calls.length,countBefore);
  assert.ok(calls.every(x=>x.path==='/api/call' && !x.headers.cookie && !x.headers.authorization && !x.data.params.accountId));
});
test('no Core redirects, no oversized response, no blind fallbacks',async t=>{
  const {calls,coreUrl}=await mock(t,(x,n)=>n===1?{status:302,headers:{location:'/not-called'},body:{}}:{body:'x'.repeat(800*1024)});
  const handle=await loadCatalog({coreUrl});
  const first=await call(handle,'/api/catalog');
  assert.equal(first.status,503);assert.equal(calls.length,1);
  assert.equal((await call(handle,'/api/catalog')).status,503);
  await assert.rejects(loadCatalog({coreUrl:'http://my-host.example.test'}),/MINIREEL_CORE_URL/);
  await assert.rejects(loadCatalog({coreUrl:'https://operator.example.test/path'}),/MINIREEL_CORE_URL/);
  assert.equal((await call(await loadCatalog({}),'/api/catalog')).status,503);
});
