import {useEffect, useRef, useState, type RefObject} from 'react';
import {Danmaku, type DmItem} from '../vendor/lvguo/danmaku.js';
import type {CinemaPrefs} from '../hooks/useCinemaState';
import {api} from '../api/http';

type Settings = {prefs:CinemaPrefs; update:(patch:Partial<CinemaPrefs>)=>void};

export function DanmakuLayer({video, seriesId, episode, prefs, status}: {
  video:RefObject<HTMLVideoElement|null>;seriesId:string;episode:number;prefs:CinemaPrefs;status:(message:string)=>void;
}) {
  const layer=useRef<HTMLDivElement>(null);
  const renderer=useRef<Danmaku|null>(null);
  useEffect(()=>{
    const v=video.current;
    if(!layer.current||!v)return;
    const dm=new Danmaku(layer.current);
    renderer.current=dm;
    const abort=new AbortController();
    const play=()=>dm.setPlaying(true);
    const pause=()=>dm.setPlaying(false);
    const seek=()=>dm.seek(v.currentTime,true);
    const tick=()=>dm.tick(v.currentTime);
    const events={playing:play,waiting:pause,pause,seeking:seek,timeupdate:tick,ended:pause};
    for(const [key,fn] of Object.entries(events))v.addEventListener(key,fn);
    dm.setPlaying(!v.paused&&v.readyState>=3);
    const query=new URLSearchParams({seriesId,episodeId:String(episode)});
    status('加载中');
    api<{items:DmItem[]}>('/catalog/danmaku?'+query,{signal:abort.signal}).then(({items})=>{
      if(abort.signal.aborted)return;
      dm.load(items,v.duration);
      dm.seek(Math.max(0,v.currentTime-1),true);
      tick();
      status(items.length?items.length+' 条':'本集暂无弹幕');
    }).catch(()=>{if(!abort.signal.aborted)status('弹幕加载失败')});
    return ()=>{
      abort.abort();
      for(const [key,fn] of Object.entries(events))v.removeEventListener(key,fn);
      dm.destroy();
      renderer.current=null;
    };
  },[video,seriesId,episode,status]);
  useEffect(()=>{
    renderer.current?.config({on:true,op:prefs.dmOpacity,speed:prefs.dmSpeed,size:prefs.dmSize,
      area:prefs.dmArea,density:prefs.dmDensity,dedup:prefs.dmDedup});
  },[prefs]);
  return <div ref={layer} className="absolute inset-0 pointer-events-none [&_canvas]:absolute [&_canvas]:inset-0 [&_canvas]:h-full [&_canvas]:w-full"/>;
}

const density=['sparse','normal','dense','unlimited'] as const;
const sliders=[
  ['dmOpacity','不透明度',.2,1,.05],
  ['dmSpeed','速度',.6,1.8,.1],
  ['dmSize','字号',.7,1.6,.1]
] as const;

function Slider({name,label,min,max,step,prefs,update}:Settings&{
  name:typeof sliders[number][0];label:string;min:number;max:number;step:number
}) {
  const [value,setValue]=useState(prefs[name]);
  useEffect(()=>setValue(prefs[name]),[prefs,name]);
  const commit=()=>{if(value!==prefs[name])update({[name]:value})};
  return <label className="flex gap-3 items-center"><span className="w-12">{label}</span>
    <input type="range" className="min-w-0 flex-1 accent-[#ebc88a]" min={min} max={max} step={step}
      value={value} onChange={e=>setValue(e.target.valueAsNumber)} onPointerUp={commit} onKeyUp={commit} onBlur={commit}/>
    <span className="w-9 text-right tabular-nums">{name==='dmSpeed'?value.toFixed(1)+'×':Math.round(value*100)+'%'}</span>
  </label>
}

export function DanmakuSettings({prefs,update,status}:Settings&{status:string}) {
  const options=(label:string,labels:string[],selected:number,choose:(i:number)=>void)=>
    <div className="flex items-center gap-1"><span className="w-12 mr-2">{label}</span>
      {labels.map((text,i)=><button key={text} aria-pressed={i===selected} onClick={()=>choose(i)}
        className="flex-1 rounded-lg py-1.5 bg-white/5 hover:bg-white/10 aria-pressed:bg-[#ecd29f] aria-pressed:text-black cursor-pointer">{text}</button>)}
    </div>;
  return <div role="group" aria-label="弹幕设置" onWheel={e=>e.stopPropagation()}
    className="absolute bottom-full mb-2 right-2 sm:right-12 w-[min(19rem,95%)] max-h-[60dvh] overflow-auto rounded-2xl bg-[#181a21]/95 backdrop-blur-xl border border-white/10 shadow-xl p-4 space-y-4 text-xs text-white">
    <div className="flex items-center justify-between"><strong className="text-sm">弹幕设置</strong><span className="text-white/60">{prefs.danmakuEnabled?status:'已关闭'}</span></div>
    {options('密度',['少','正常','多','不限'],density.indexOf(prefs.dmDensity),i=>update({dmDensity:density[i]}))}
    {options('区域',['1/4','半屏','3/4','全屏'],prefs.dmArea*4-1,i=>update({dmArea:(i+1)/4}))}
    {sliders.map(([name,label,min,max,step])=><Slider key={name} {...{name,label,min,max,step,prefs,update}}/>)}
    <label className="flex justify-between cursor-pointer">弹幕去重<input type="checkbox" className="accent-[#ebc88a]" checked={prefs.dmDedup} onChange={e=>update({dmDedup:e.target.checked})}/></label>
  </div>
}
