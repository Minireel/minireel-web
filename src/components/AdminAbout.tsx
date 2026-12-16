import { useEffect, useState } from 'react';
import { Boxes, ExternalLink, Globe, RefreshCw, Upload } from 'lucide-react';
import { api, DEMO_MODE } from '../api/http';

type Component = 'web' | 'core';
type Candidate = {component: Component; version: string; checksum?: string};
type Status = {
  enabled: boolean;
  installed: Record<Component, string>;
  latest?: Record<Component, {version?: string; available?: boolean; error?: string}>;
  arch?: string;
  last?: string;
};
const names = {web:'MiniReel Web', core:'lvguo-core'};
const button = 'inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium cursor-pointer disabled:opacity-50 disabled:cursor-default';
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export function AdminAbout() {
  const [info,setInfo] = useState<Status>();
  const [busy,setBusy] = useState('');
  const [error,setError] = useState('');
  const [candidate,setCandidate] = useState<Candidate>();
  const [checked,setChecked] = useState('');

  useEffect(() => {
    if (DEMO_MODE) return;
    const controller = new AbortController();
    api<Status>('/update',{signal:controller.signal}).then(setInfo).catch(e=>{
      if(!controller.signal.aborted) setError(e.message);
    });
    return () => controller.abort();
  },[]);

  async function run(label:string, task:()=>Promise<void>) {
    setBusy(label);
    setError('');
    try { await task(); }
    catch (e) { setError(e instanceof Error ? e.message : '操作未完成，请重试'); }
    finally { setBusy(''); }
  }

  function check() {
    void run('正在检查两个组件的 GitHub Release…', async()=>{
      const data = await api<Status>('/update/check',{method:'POST'});
      setInfo(data);
      setChecked(new Date().toLocaleTimeString('zh-CN'));
    });
  }

  function upload(component:Component,file?:File) {
    if(!file) return;
    void run('正在验证发布签名和系统架构…',async()=>{
      if(file.size > 24*1024*1024) throw Error('ZIP 不能超过 24 MiB');
      const response = await fetch('/api/update/upload?component='+component,{
        method:'POST',headers:{'Content-Type':'application/zip'},body:file,
      });
      const result = await response.json().catch(()=>null);
      if(!response.ok || !result?.ok) throw Error(result?.error || '上传失败，请检查反向代理的上传限制');
      setCandidate({component,version:result.version,checksum:result.checksum});
    });
  }

  function apply(target:Candidate) {
    setCandidate(undefined);
    void run('正在安装 '+names[target.component]+' 并检查启动状态…',async()=>{
      await api('/update/apply?component='+target.component,{method:'POST',body:target});
      for(let attempt=0;attempt<30;attempt++) {
        await delay(1500);
        const status = await api<Status>('/update',{signal:AbortSignal.timeout(3500)}).catch(()=>null);
        if(!status) continue;
        setInfo(status);
        setChecked('');
        if(status.installed[target.component]===target.version) {
          if(target.component==='web') window.location.reload();
          return;
        }
        if(status.last?.includes('失败')) throw Error(status.last);
      }
      throw Error('尚未确认安装结果，请刷新页面检查当前版本。');
    });
  }

  const disabled = Boolean(busy || candidate || !info?.enabled);
  return <div className="flex flex-col gap-5">
    <section className="rounded-[26px] bg-surface p-6 shadow-card">
      <div className="flex items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <img className="size-12" src="/MiniReel-Gold-Logo.svg" alt="" />
          <div>
            <h2 className="font-display text-xl font-semibold text-ink-strong">MiniReel Web</h2>
            <p className="mt-1 text-xs text-ink-secondary">{info?.enabled ? 'Linux · Docker · '+info.arch : DEMO_MODE ? '设计预览' : info ? '仅 Linux Docker 部署支持站内更新' : '正在读取版本…'}</p>
          </div>
        </div>
        <button type="button" onClick={check} disabled={disabled && !(error && !info && !busy)} className={button+' btn-primary-cinema'}>
          <RefreshCw size={15} className={busy?'animate-spin':''}/>检查更新
        </button>
      </div>
      <div className="mt-7 grid gap-4 md:grid-cols-2">
        {(['web','core'] as const).map(component=>{
          const latest = info?.latest?.[component];
          const installed = info?.installed[component];
          const Icon = component==='web' ? Globe : Boxes;
          return <article key={component} className="rounded-[22px] bg-subtle p-5">
            <h3 className="flex items-center gap-2 text-sm font-medium text-ink-secondary"><Icon size={16}/>{names[component]}</h3>
            <div className="mt-4 flex items-center gap-3">
              <strong className="text-2xl tabular-nums text-ink-strong">{installed?'v'+installed:'—'}</strong>
              {latest?.version&&<span className="rounded-full bg-chip px-3 py-1 text-xs text-accent-mist">{latest.available?'新版本 v'+latest.version:'已是最新'}</span>}
            </div>
            <p className="mt-2 min-h-9 text-xs leading-5 text-ink-secondary">{latest?.error || (component==='web'?'管理后台、播放界面与站点服务':'片库、弹幕与播放服务')}</p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <label className={button+' glass-pill '+(disabled?'opacity-50':'')}>
                <Upload size={15}/>上传 ZIP
                <input type="file" aria-label={'上传 '+names[component]+' ZIP'} accept=".zip,application/zip" className="sr-only" disabled={disabled}
                  onChange={e=>{upload(component,e.currentTarget.files?.[0]);e.currentTarget.value='';}}/>
              </label>
              {latest?.available && latest.version && <button type="button" disabled={disabled} onClick={()=>setCandidate({component,version:latest.version!})} className={button+' btn-primary-cinema'}>在线更新</button>}
            </div>
          </article>;
        })}
      </div>
      {candidate&&<div className="mt-5 rounded-2xl bg-chip p-5 text-sm" role="group" aria-label="确认安装">
        <strong>{candidate.checksum?'ZIP 签名已验证':'来自 GitHub Release'} · {names[candidate.component]} v{candidate.version}</strong>
        <p className="my-3 text-xs text-ink-secondary">安装期间服务会短暂中断，建议先备份数据。仅支持升级，启动检查失败时会恢复原版本。</p>
        <button className={button+' btn-primary-cinema'} onClick={()=>apply(candidate)}>确认安装</button>
        <button className={button} onClick={()=>setCandidate(undefined)}>取消</button>
      </div>}
      {error&&<p role="alert" className="mt-4 text-sm text-red-500">{error}</p>}
      <p role="status" className="mt-4 text-xs text-ink-secondary">{busy || (checked?'上次检查 '+checked:info?.last)}</p>
    </section>
    <section className="rounded-[26px] bg-surface p-6 text-sm shadow-card">
      <h2 className="font-semibold text-ink-strong">离线更新</h2>
      <p className="my-3 text-xs leading-6 text-ink-secondary">请从 MiniReel Web 的发布页下载签名 ZIP。Core 请选择与服务器架构一致的版本。每个文件上限为 24 MiB。</p>
      <div className="flex gap-6">{[['发布与下载','Minireel/minireel-web/releases'],['Core 项目','Amor5207/lvguo-core']].map(([label,path])=>
        <a key={path} className="inline-flex items-center gap-2 text-xs text-accent-mist" href={'https://github.com/'+path} target="_blank" rel="noreferrer">{label}<ExternalLink size={14}/></a>)}</div>
    </section>
  </div>;
}
