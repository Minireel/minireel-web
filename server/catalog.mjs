import { createCorePlayback } from './core-playback.mjs';
import { createCoreMetadata } from './core-metadata.mjs';

const ID = /^[\w-]{1,100}$/;
const FORMATS = ['真人剧', '漫剧', '精品微剧', 'AI剧'];
const GENRES = ['古装','玄幻','都市','甜宠','悬疑','逆袭','年代','科幻','轻喜'];
const BOARDS = ['hot','new','rating','collect','comic'];
const MOTIFS = ['sword-moon','crimson-palace','neon-rain','golden-gourd','velvet-rose','cyber-rift','vintage-lamp','eclipse-throne','mist-peak','starlight-stage','rain-alley','amber-letter'];
const PALETTE = {bgFrom:'#1C2534',bgMid:'#3A485E',bgTo:'#151B26',accent:'#ECD29F',glow:'#91A9C5',ink:'#FFF4DF'};
const TEXT = (v, max, fallback = '') => typeof v === 'string' ? v.slice(0, max) : fallback;
const STRINGS = (v,max=24) => Array.isArray(v) ? v.filter(x=>typeof x==='string').slice(0,max).map(x=>x.slice(0,80)) : [];
const NUMBER = (v, min, max, fallback) => Number.isFinite(v) && v>=min && v<=max ? v : fallback;
const plain = x => x && typeof x==='object' && !Array.isArray(x);
function normalizeDrama(raw) {
  if (!plain(raw) || typeof raw.id!=='string' || !ID.test(raw.id) || !TEXT(raw.title,160).trim() || !Number.isInteger(raw.totalEpisodes) || raw.totalEpisodes<1 || raw.totalEpisodes>1000) return null;
  const palette=Object.fromEntries(Object.entries(PALETTE).map(([k,value])=>[k,typeof raw.palette?.[k]==='string' && /^#[0-9a-f]{6}$/i.test(raw.palette[k]) ? raw.palette[k] : value]));
  return {
    id: raw.id, title: TEXT(raw.title,160), shortTitle: TEXT(raw.shortTitle,90,TEXT(raw.title,90)),
    tagline: TEXT(raw.tagline,220), format: FORMATS.includes(raw.format) ? raw.format : '真人剧',
    genres: STRINGS(raw.genres).filter(g=>GENRES.includes(g)), tags: STRINGS(raw.tags), year: NUMBER(raw.year,1900,2200,0),
    totalEpisodes: raw.totalEpisodes, status: raw.status==='已完结' ? '已完结' : '更新中',
    rating: NUMBER(raw.rating,0,10,0), heat: TEXT(raw.heat,24,'—'), heatValue: NUMBER(raw.heatValue,0,1e12,0),
    collectCount: TEXT(raw.collectCount,24,'—'), likeCount: TEXT(raw.likeCount,24,'—'),
    commentCount: 0, isNew: raw.isNew===true, isFeatured: raw.isFeatured===true,
    director: TEXT(raw.director,80,'—'), cast: STRINGS(raw.cast), synopsis: TEXT(raw.synopsis,1600),
    motif: MOTIFS.includes(raw.motif) ? raw.motif : 'amber-letter', palette,
    boards: STRINGS(raw.boards).filter(x=>BOARDS.includes(x)), danmaku:[], comments:[], sceneLines:[],
    episodeDurationSec: NUMBER(raw.episodeDurationSec,0,86400,0),
  };
}
export function approvedOrigins(input) {
  const values=typeof input==='string' ? input.split(',') : Array.isArray(input) ? input : [];
  return new Set(values.map(s=>typeof s==='string' ? s.trim() : '').filter(s=>{
    try {const u=new URL(s);return u.protocol==='https:' && s===u.origin;} catch {return false;}
  }));
}
const send=(res,status,body)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(body));};
export function coverPolicy(coreUrl, configured) {
  return configured ?? (coreUrl ? 'https://p3-novel.byteimg.com' : '');
}
export async function loadCatalog({coverOrigins,coreUrl,coreTimeoutMs}={}) {
  const covers=approvedOrigins(coverPolicy(coreUrl,coverOrigins));
  function coverURL(value){
    if(typeof value!=='string'||value.length>3072)return undefined;
    try{
      const u=new URL(value);
      if(!covers.has(u.origin)||u.username||u.password||u.hash||/\.(mp[34]|webm|m3u8|mpd)(?:$|\/)/i.test(u.pathname))return undefined;
      return u.href;
    }catch{return undefined;}
  }
  const core=createCoreMetadata({coreUrl,normalizeDrama,coverURL,timeoutMs:coreTimeoutMs});
  const playback=core && createCorePlayback(coreUrl);
  return async(req,res)=>{
    const {pathname,searchParams}=new URL(req.url,'http://minireel.local');
    if(!core){send(res,503,{ok:false,error:'未配置 Core'});return true;}
    if(req.method!=='GET'){send(res,405,{ok:false,error:'不支持此请求方式'});return true;}
    const op=pathname.match(/^\/api\/catalog\/(play|stream|danmaku)$/)?.[1];
    if(op){
      const id=searchParams.get('seriesId'),ep=searchParams.get('episodeId');
      if(!/^\d{1,25}$/.test(id)||!/^[1-9]\d{0,3}$/.test(ep)){
        send(res,400,{ok:false,error:'剧集编号无效'});return true;
      }
      const quality=searchParams.get('q')??'1080p';
      if(op==='stream'&&!['1080p','720p'].includes(quality)){
        send(res,400,{ok:false,error:'不支持的清晰度'});return true;
      }
      await playback(req,res,id,ep,op,quality);
      return true;
    }
    try{
      const result=await core.get(pathname,searchParams);
      if(result===undefined)return false;
      if(!result)send(res,404,{ok:false,error:'未找到此剧的资料'});
      else send(res,200,{ok:true,provider:'core',...result});
    }catch(e){
      const known=[400,404].includes(e.code);
      send(res,known?e.code:503,{ok:false,error:known?e.message:'片库数据源暂不可用'});
    }
    return true;
  };
}
