/// <reference types="vite/client" />
export interface MediaSource { url: string; mimeType: string; demo: boolean }
const env = import.meta.env ?? {};
export const isDemoMedia = env.VITE_MINIREEL_DEMO === '1';
export async function getPlaybackSource(seriesId:string,episode:number,signal:AbortSignal):Promise<MediaSource|null> {
  if(!/^[\w-]{1,100}$/.test(seriesId)||!Number.isSafeInteger(episode)||episode<1)return null;
  if(isDemoMedia)return {url:new URL((env.BASE_URL ?? '/')+'minireel-motion-demo.mp4',window.location.origin).href,mimeType:'video/mp4',demo:true};
  const query=new URLSearchParams({seriesId,episodeId:String(episode)});
  const response=await fetch('/api/catalog/play?'+query,{signal,credentials:'same-origin',cache:'no-store',redirect:'error',headers:{Accept:'application/json'}});
  if(!response.ok || !response.headers.get('content-type')?.includes('application/json'))return null;
  const data=await response.json();
  if(data?.ok===true && data.core===true)return {url:'/api/catalog/stream?'+query,mimeType:'video/mp4',demo:false};
  return null;
}
