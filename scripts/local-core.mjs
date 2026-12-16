import {spawn} from 'node:child_process';
import {join} from 'node:path';
import {existsSync} from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';

const host='127.0.0.1';
const core='http://127.0.0.1:8780';
const origin='http://127.0.0.1:8787';
async function reachable(url) {
  try {
    const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(1200)});
    await response.body?.cancel();
    return response.ok;
  }catch{return false;}
}
if(await reachable(origin))throw Error('请先在旧版 MiniReel 窗口按 Ctrl+C 停止 8787 服务，再重新启动。');
if(!existsSync('dist/index.html'))throw Error('请先执行 pnpm build');
const ready=()=>reachable(core+'/api/capabilities');
if(!await ready()){
  const root=process.env.LOCALAPPDATA;
  if(!root)throw Error('请先启动 Core HTTP 服务 127.0.0.1:8780');
  const dir=join(root,'MiniReelWeb');
  const exe=join(dir,'lvguo-core','target','debug','lvguo-web.exe');
  const dll=join(root,'Programs','LvguoPC','lvguo_core.dll');
  if(!existsSync(exe)||!existsSync(dll))throw Error('找不到本机 Core，请先启动 Core HTTP 服务 127.0.0.1:8780');
  const child=spawn(exe,['--listen','127.0.0.1:8780','--core',dll,'--data-dir',join(dir,'core-data')],
    {windowsHide:true,stdio:'inherit',env:{SystemRoot:process.env.SystemRoot,LOCALAPPDATA:root,TEMP:process.env.TEMP,PATH:process.env.PATH}});
  child.unref();
  process.once('exit',()=>{if(child.exitCode===null)child.kill();});
  const deadline=Date.now()+20000;
  while(!await ready()){
    if(child.exitCode!==null||Date.now()>deadline)throw Error('Core 启动失败，请检查 8780 端口与 Core 输出');
    await delay(300);
  }
}
Object.assign(process.env,{PORT:'8787',MINIREEL_BIND:host,MINIREEL_ORIGIN:origin,MINIREEL_CORE_URL:core});
await import('../server/start.mjs');
