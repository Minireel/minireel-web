import {DanmakuLayer, DanmakuSettings} from './Danmaku';
import { RoomDiscussion } from './RoomDiscussion';
import { canPlayEpisode, preferredEpisode, catalogPath, useCoreCatalogPage } from '../hooks/useCatalog';
import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  SlidersHorizontal, PictureInPicture2,
  Play,
  Pause,
  SkipForward,
  Star,
  Heart,
  MessageCircle,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  PanelRightClose,
  PanelRightOpen,
  ChevronUp,
  ChevronDown,
  ArrowLeft,
  Sparkles,
  Info,
  EyeOff,
  Eye,
  ThumbsUp,
  Flame,
  Layers,
  Check,
} from 'lucide-react';
import {
  Drama,
  formatDuration,
  getEpisodeTitle,
} from '../data/dramas';
import { CinemaPrefs, WatchRecord } from '../hooks/useCinemaState';
import { CinemaPoster } from './CinemaPoster';
import { getPlaybackSource, QUALITIES, isDemoMedia, type MediaSource } from '../data/coreMedia';

interface UnifiedPlayerProps {
  wheelEnabled: boolean;
  drama: Drama;
  episode: number;
  queue: Drama[];
  moreRecommendations?: () => void;
  homeFeed: boolean;
  feedStatus?: string;
  backLabel?: string;
  onBack?: () => void;
  onSelectDrama: (dramaId: string, episode?: number) => void;
  onSelectEpisode: (episode: number) => void;
  onOpenDetail: (dramaId: string) => void;
  isFavorite: boolean;
  isLiked: boolean;
  onToggleLike: (dramaId: string) => void;
  onToggleFavorite: (dramaId: string) => void;
  prefs: CinemaPrefs;
  onUpdatePrefs: (patch: Partial<CinemaPrefs>) => void;
  history: Record<string, WatchRecord>;
  onRecordProgress: (dramaId: string, episode: number, progress: number) => void;
  customComments: Drama['comments'];
  onToast: (message: string) => void;
}

type DrawerTab = 'seasons' | 'episodes' | 'comments' | 'recommend';

function EpisodeRanges({ranges,index,select}:{ranges:{label:string}[];index:number;select:(index:number)=>void}) {
  const strip=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const row=strip.current;
    const item=row?.children[index] as HTMLElement|undefined;
    if(!row||!item)return;
    const reveal=()=>{
      const left=item.offsetLeft, right=left+item.offsetWidth;
      const space=Math.min(90,row.clientWidth/3);
      if(left<row.scrollLeft+space||right>row.scrollLeft+row.clientWidth-space){
        row.scrollTo({left:left+(item.offsetWidth-row.clientWidth)/2,behavior:'smooth'});
      }
    };
    const observer=new ResizeObserver(reveal);
    observer.observe(row);
    return ()=>observer.disconnect();
  },[index,ranges]);
  return <div ref={strip} className="relative mb-3 flex min-w-0 max-w-full items-center gap-2 overflow-x-auto no-scrollbar">
    {ranges.map((r,i)=><button key={r.label} aria-pressed={i===index} onClick={()=>select(i)}
      className={'shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer '+(i===index?'pill-active-cinema':'bg-subtle text-ink-secondary hover:text-ink-strong')}>{r.label}</button>)}
  </div>
}

const SPEEDS = [0.75, 1, 1.25, 1.5, 2];

export const UnifiedPlayer: React.FC<UnifiedPlayerProps> = ({
  wheelEnabled,
  drama,
  episode,
  queue, homeFeed, moreRecommendations, feedStatus,
  backLabel,
  onBack,
  onSelectDrama,
  onSelectEpisode,
  onOpenDetail,
  isFavorite,
  isLiked,
  onToggleLike,
  onToggleFavorite,
  prefs,
  onUpdatePrefs,
  history,
  onRecordProgress,
  customComments,
  onToast,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [wide, setWide] = useState(() => window.matchMedia('(min-width: 64rem)').matches);
  useEffect(() => {
    const query = window.matchMedia('(min-width: 64rem)');
    const update = () => { setWide(query.matches); setMobileDrawerOpen(false); };
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>('episodes');
  const [cleanMode, setCleanMode] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [menu, setMenu] = useState<'speed' | 'quality' | null>(null);
  const [showVolumeSlider, setShowVolumeSlider] = useState(false);
  const [hoverProgress, setHoverProgress] = useState<number | null>(null);

  const [likedCommentIds, setLikedCommentIds] = useState<Record<string, boolean>>({});

  const [epRangeIndex, setEpRangeIndex] = useState(0);
  const [slideDirection, setSlideDirection] = useState<1 | -1>(1);

  const stageRef = useRef<HTMLDivElement>(null);
  const wheelLockRef = useRef<number>(0);
  const lastSavedRef = useRef<number>(0);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [retry, setRetry] = useState(0);
  const [media, setMedia] = useState<{ key: string; source: MediaSource | null }>();
  const [playbackError, setPlaybackError] = useState<string>();
  const episodeKey = drama.id + ':' + episode;
  const playKey = episodeKey + ':' + retry + ':' + prefs.quality;
  const resume = useRef<{ episodeKey: string; time: number; paused: boolean } | null>(null);
  const source = media?.key === playKey ? media.source : null;
  const selectedPlayable = canPlayEpisode(drama, episode);
  const upcomingPlayable = canPlayEpisode(drama, episode + 1);

  const [dmOpen,setDmOpen]=useState(false);
  const [dmStatus,setDmStatus]=useState('');
  const [pip,setPip]=useState(false);
  const [idle,setIdle]=useState(false);
  const bar=useRef<HTMLDivElement>(null);
  const hideTimer=useRef<number>(0);
  const hidden=isPlaying && idle && !dmOpen && !menu && !showVolumeSlider && !isBuffering;
  const wake=useCallback(()=>{
    clearTimeout(hideTimer.current);
    setIdle(false);
    hideTimer.current=window.setTimeout(()=>setIdle(true),1500);
  },[]);
  useEffect(()=>{
    wake();
    return ()=>clearTimeout(hideTimer.current);
  },[wake,isPlaying,dmOpen,menu,playKey]);
  useEffect(()=>{
    const close=(e:Event)=>{
      if(e instanceof KeyboardEvent ? e.key==='Escape' : !bar.current?.contains(e.target as Node)){
        setDmOpen(false);setMenu(null);
      }
    };
    document.addEventListener('pointerdown',close);
    document.addEventListener('keydown',close);
    return ()=>{document.removeEventListener('pointerdown',close);document.removeEventListener('keydown',close)};
  },[]);
  useEffect(()=>{
    const v=videoRef.current;
    const sync=()=>setPip(!!v && document.pictureInPictureElement===v);
    sync();
    v?.addEventListener('enterpictureinpicture',sync);
    v?.addEventListener('leavepictureinpicture',sync);
    return ()=>{
      v?.removeEventListener('enterpictureinpicture',sync);
      v?.removeEventListener('leavepictureinpicture',sync);
    };
  },[source]);
  const togglePip=async()=>{
    try{
      if(document.pictureInPictureElement)await document.exitPictureInPicture();
      else await videoRef.current?.requestPictureInPicture();
    }catch{onToast('当前浏览器无法切换画中画');}
  };

  const seek = useCallback((value: number, relative = false) => {
    const v = videoRef.current;
    if (!v || !Number.isFinite(v.duration) || v.duration <= 0) return;
    v.currentTime = Math.max(0, Math.min(v.duration, value + (relative ? v.currentTime : 0)));
    setCurrentTime(v.currentTime);

  }, []);

  const currentIndex = useMemo(
    () => Math.max(0, queue.findIndex((d) => d.id === drama.id)),
    [queue, drama.id]
  );

  useEffect(() => {
    setEpRangeIndex(Math.floor((episode - 1) / 30));
  }, [episode, drama.id]);

  useEffect(() => {
    const controller = new AbortController();
    if (resume.current?.episodeKey !== episodeKey) resume.current = null;
    videoRef.current?.pause();
    setIsPlaying(false);
    setIsBuffering(true);
    setCurrentTime(0);
    setDuration(0);
    setBuffered(0);

    setPlaybackError(undefined);
    lastSavedRef.current = 0;
    if (!selectedPlayable) {
      setIsBuffering(false);
      setMedia({key:playKey,source:null});
      setPlaybackError('此集暂无可用片源');
      return;
    }
    void getPlaybackSource(drama.id, episode, prefs.quality, controller.signal)
      .then((address) => {
        if (controller.signal.aborted) return;
        if (address && !document.createElement('video').canPlayType(address.mimeType)) {
          setPlaybackError('当前浏览器不支持该视频格式');
          setIsBuffering(false);
          return;
        }
        setMedia({key: playKey, source: address});
        if (!address) {
          setPlaybackError('暂无可用片源');
          setIsBuffering(false);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setPlaybackError('片源请求失败，请稍后重试');
          setIsBuffering(false);
        }
      });
    return () => controller.abort();
  }, [drama.id, episode, episodeKey, playKey, prefs.quality, selectedPlayable]);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.playbackRate = prefs.playbackRate;
    v.volume = Math.max(0, Math.min(1, prefs.volume));
    v.muted = prefs.muted;
  }, [source, prefs.playbackRate, prefs.volume, prefs.muted]);

  const record = (v: HTMLVideoElement, force = false) => {
    const now = Date.now();
    if (v.currentTime <= 0 || !Number.isFinite(v.duration) || v.duration <= 0) return;
    if (force || now - lastSavedRef.current >= 2500) {
      lastSavedRef.current = now;
      onRecordProgress(drama.id, episode, Math.min(1, v.currentTime / v.duration));
    }
  };

  const togglePlay = useCallback(() => {
    if (!selectedPlayable) return;
    if (playbackError) { setRetry((v) => v + 1); return; }
    const v = videoRef.current;
    if (!v) return;

    if (v.paused) {
      if (v.ended) v.currentTime = 0;
      void v.play().catch(() => {});
    } else {
      v.pause();

    }
  }, [playbackError, selectedPlayable]);

  const atFeedEnd = homeFeed && currentIndex === queue.length - 1;
  const prefetched = useRef<string | null>(null);
  const advanceFrom = useRef<string | null>(null);
  useEffect(() => {
    if (!atFeedEnd || !moreRecommendations || feedStatus === 'error' || prefetched.current === drama.id) return;
    prefetched.current = drama.id;
    if (feedStatus !== 'loading') moreRecommendations();
  }, [atFeedEnd, drama.id, feedStatus, moreRecommendations]);

  const switchDramaByOffset = useCallback(
    (delta: 1 | -1) => {
      advanceFrom.current = null;
      if (delta === 1 && atFeedEnd) {
        if (!moreRecommendations) {
          onToast('暂无更多推荐');
          return;
        }
        advanceFrom.current = episodeKey;
        if (feedStatus !== 'loading') moreRecommendations();
        return;
      }
      if (queue.length <= 1) return;
      const nextIdx = (currentIndex + delta + queue.length) % queue.length;
      setSlideDirection(delta);
      const target = queue[nextIdx];
      const rec = history[target.id];
      onSelectDrama(target.id, preferredEpisode(target, rec?.episode ?? 1) ?? 1);
    },
    [queue, currentIndex, history, onSelectDrama, atFeedEnd, moreRecommendations, feedStatus, episodeKey, onToast]
  );

  useEffect(() => {
    if (!advanceFrom.current) return;
    if (!homeFeed || advanceFrom.current !== episodeKey) {
      advanceFrom.current = null;
      return;
    }
    if (feedStatus === 'loading') return;
    advanceFrom.current = null;
    if (!atFeedEnd) switchDramaByOffset(1);
    else onToast(feedStatus === 'error' ? '推荐加载失败，请向下重试' : '暂时没有新推荐');
  }, [homeFeed, episodeKey, feedStatus, atFeedEnd, switchDramaByOffset, onToast]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest('input,textarea,button,select,[contenteditable=true]')) return;

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.code === 'ArrowDown') {
        e.preventDefault();
        switchDramaByOffset(1);
      } else if (e.code === 'ArrowUp') {
        e.preventDefault();
        switchDramaByOffset(-1);
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        seek(10, true);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        seek(-10, true);
      } else if (e.key.toLowerCase() === 'd') {
        onUpdatePrefs({ danmakuEnabled: !prefs.danmakuEnabled });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [togglePlay, switchDramaByOffset, seek, onUpdatePrefs, prefs.danmakuEnabled]);

  const handleStageWheel = (e: React.WheelEvent) => {
    if (Math.abs(e.deltaY) < 35) return;
    const now = Date.now();
    if (now - wheelLockRef.current < 680) return;
    wheelLockRef.current = now;
    switchDramaByOffset(e.deltaY > 0 ? 1 : -1);
  };

  const handleFullscreen = () => {
    if (!stageRef.current) return;
    if (!document.fullscreenElement) {
      stageRef.current.requestFullscreen?.().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen?.().catch(() => {});
      setIsFullscreen(false);
    }
  };

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const activeScene = useMemo(() => {
    const lines = drama.sceneLines;
    if (!lines.length) return null;
    const idx = Math.floor((currentTime / 14 + episode) % lines.length);
    return lines[idx];
  }, [drama.sceneLines, currentTime, episode]);

  const epRanges = useMemo(() => {
    const ranges: { start: number; end: number; label: string }[] = [];
    for (let s = 1; s <= drama.totalEpisodes; s += 30) {
      const e = Math.min(s + 29, drama.totalEpisodes);
      ranges.push({ start: s, end: e, label: `${s}-${e}` });
    }
    return ranges;
  }, [drama.totalEpisodes]);

  const activeRange = epRanges[epRangeIndex] ?? epRanges[0];

  const allComments = useMemo(
    () => [...customComments, ...drama.comments],
    [customComments, drama.comments]
  );

  const showSeasons = drawerTab === 'seasons';
  const seasons = useCoreCatalogPage(
    wide && drawerOpen && showSeasons ? catalogPath('seasons', { id: drama.id }) : null
  );
  const recommendedDramas = useMemo(
    () => queue.filter((d) => d.id !== drama.id),
    [queue, drama.id]
  );

  const progressRatio = duration > 0 ? Math.min(1, currentTime / duration) : 0;

  return (
    <div className="relative h-full w-full overflow-hidden flex items-stretch gap-4 px-2 pb-20 pt-20 sm:px-4 sm:pb-4 md:px-6 md:pb-6">
      {/* Gentle atmospheric ambient bleed */}
      <AnimatePresence mode="wait">
        {prefs.ambientGlow && (
          <motion.div
            key={drama.id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.9, ease: 'easeOut' }}
            className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
          >
            <div
              className="absolute -top-24 left-[18%] h-[520px] w-[520px] rounded-full blur-[160px] opacity-[0.16]"
              style={{ backgroundColor: drama.palette.glow }}
            />
            <div
              className="absolute bottom-[-120px] right-[24%] h-[460px] w-[460px] rounded-full blur-[170px] opacity-[0.12]"
              style={{ backgroundColor: '#7D95B8' }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Cinema Stage */}
      <div
        ref={stageRef}
        onPointerMove={e=>{if(e.pointerType!=='touch')wake()}} onPointerDown={e=>{if(e.pointerType!=='touch'||!hidden)wake()}} onKeyDown={wake}
        onWheel={wheelEnabled ? handleStageWheel : undefined}
        className="relative z-10 flex-1 min-w-0 h-full rounded-[26px] overflow-hidden bg-[#111319] shadow-cinema group select-none"
      >
        <AnimatePresence mode="wait" custom={slideDirection}>
          <motion.div
            key={`${drama.id}-${episode}`}
            custom={slideDirection}
            initial={{ opacity: 0.25, y: slideDirection * 24, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: slideDirection * -20, scale: 0.99 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            onClick={(event)=>{
              if(dmOpen||menu){setDmOpen(false);setMenu(null);return;}
              if(hidden && 'pointerType' in event.nativeEvent && event.nativeEvent.pointerType==='touch'){wake();return;}
              togglePlay();
            }}
            onDoubleClick={(e) => {
              e.stopPropagation();
              if (!isFavorite) {
                onToggleFavorite(drama.id);
                onToast('已加入收藏');
              }

            }}
            className="relative h-full w-full cursor-pointer overflow-hidden"
          >
            {source && !playbackError ? (
              <video
                key={playKey} ref={videoRef} src={source.url} playsInline preload="metadata"
                crossOrigin={source.demo ? undefined : "anonymous"}
                muted={prefs.muted}
                aria-label={drama.shortTitle + ' 第 ' + episode + ' 集'}
                className="pointer-events-none absolute inset-0 h-full w-full bg-[#111319] object-contain"
                onLoadedMetadata={(e) => {
                  const v = e.currentTarget;
                  if (v !== videoRef.current) return;
                  setDuration(Number.isFinite(v.duration) ? v.duration : 0);
                  v.playbackRate = prefs.playbackRate;
                  v.volume = Math.max(0, Math.min(1, prefs.volume));
                  const saved = history[drama.id];
                  const pending = resume.current;
                  if (pending?.episodeKey === episodeKey) {
                    resume.current = null;
                    v.currentTime = Math.min(pending.time, Number.isFinite(v.duration) ? v.duration : pending.time);
                    setCurrentTime(v.currentTime);
                    if (pending.paused) {
                      setIsBuffering(false);
                      return;
                    }
                  } else if (saved?.episode === episode && saved.progress > 0.02 && saved.progress < 0.94 && Number.isFinite(v.duration)) {
                    v.currentTime = saved.progress * v.duration;
                    setCurrentTime(v.currentTime);
                  }
                  void v.play().catch(() => { if (v === videoRef.current) setIsBuffering(false); });
                }}
                onDurationChange={(e) => {
                  const v = e.currentTarget;
                  if (v === videoRef.current && Number.isFinite(v.duration)) setDuration(v.duration);
                }}
                onWaiting={(e) => { if (e.currentTarget === videoRef.current) setIsBuffering(true); }}
                onCanPlay={(e) => { if (e.currentTarget === videoRef.current) setIsBuffering(false); }}
                onPlaying={(e) => { if (e.currentTarget === videoRef.current) { setIsPlaying(true); setIsBuffering(false); } }}
                onPause={(e) => {
                  if (e.currentTarget === videoRef.current) { setIsPlaying(false); setIsBuffering(false); record(e.currentTarget, true); }
                }}
                onSeeked={(e) => {
                  if (e.currentTarget === videoRef.current) record(e.currentTarget, true);
                }}
                onTimeUpdate={(e) => {
                  if (e.currentTarget !== videoRef.current) return;
                  setCurrentTime(e.currentTarget.currentTime);
                  if (!e.currentTarget.paused) record(e.currentTarget);
                }}
                onProgress={(e) => {
                  const v = e.currentTarget;
                  if (v === videoRef.current && v.buffered.length && Number.isFinite(v.duration) && v.duration > 0) setBuffered(Math.min(1, v.buffered.end(v.buffered.length - 1) / v.duration));
                }}
                onEnded={(e) => {
                  if (e.currentTarget !== videoRef.current) return;
                  record(e.currentTarget, true);
                  setIsPlaying(false);
                  if (prefs.autoPlayNext && upcomingPlayable) onSelectEpisode(episode + 1);
                }}
                onError={(e) => {
                  if (e.currentTarget !== videoRef.current) return;
                  setIsPlaying(false);
                  setIsBuffering(false);
                  setPlaybackError('视频无法载入，请重试或切换剧集');
                }}
              />
            ) : <CinemaPoster drama={drama} variant="stage" showTitle={false} className="h-full w-full" />}
            {isDemoMedia && <span className="absolute right-5 top-16 z-10 rounded-full bg-black/55 px-3 py-1 text-[11px] text-white/85">演示样片</span>}
            {playbackError && <div className="absolute inset-0 z-20 grid place-content-center bg-black/55 text-center text-white" role="status">
              <span>{playbackError}</span>{selectedPlayable && <span className="mt-2 text-xs text-white/70">点击重试</span>}
            </div>}

            {!source && <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'linear-gradient(180deg, rgba(13,14,18,0.52) 0%, rgba(13,14,18,0.06) 24%, rgba(13,14,18,0.08) 65%, rgba(13,14,18,0.88) 100%)',
              }}
            />}

            {isDemoMedia && isPlaying && !isBuffering && (
              <div className="pointer-events-none absolute inset-0 overflow-hidden">
                {[0, 1, 2, 3, 4].map((idx) => (
                  <span
                    key={idx}
                    className="animate-float-slow absolute rounded-full blur-[1px]"
                    style={{
                      width: `${4 + (idx % 3) * 3}px`,
                      height: `${4 + (idx % 3) * 3}px`,
                      left: `${16 + idx * 17}%`,
                      top: `${24 + ((idx * 19) % 45)}%`,
                      backgroundColor: '#F1F3F6',
                      opacity: 0.22,
                      animationDelay: `${idx * 1.1}s`,
                    }}
                  />
                ))}
              </div>
            )}

            {/* Centerpiece Cinematic Scene Frame */}
            <div className={source && !source.demo ? 'hidden' : 'pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-8 pb-24'}>
              <motion.div
                key={`scene-${activeScene?.mood}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: isBuffering ? 0 : 1, y: 0 }}
                transition={{ duration: 0.6 }}
                className="max-w-xl text-center flex flex-col items-center"
              >
                <div className="mb-5 inline-flex items-center gap-2 rounded-full bg-black/35 px-3.5 py-1 text-[11px] tracking-[0.18em] text-[#DCE1EA]/85 backdrop-blur-md">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#9CB2CF] animate-pulse" />
                  <span>{getEpisodeTitle(drama, episode)}</span>
                  <span className="opacity-45">·</span>
                  <span>{activeScene?.mood ?? drama.tagline}</span>
                </div>

                <h2 className="font-display text-3xl md:text-5xl font-semibold tracking-[0.12em] text-[#F5F7FA]/92 drop-shadow-[0_10px_30px_rgba(0,0,0,0.85)]">
                  {drama.shortTitle}
                </h2>
                <p className="mt-3 text-sm md:text-base text-[#E2E6EE]/65 tracking-[0.14em] font-light">
                  {drama.tagline}
                </p>
              </motion.div>

              {/* Live Cinema Subtitles */}
              {activeScene && !isBuffering && (
                <motion.div
                  key={`sub-${activeScene.text}`}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4 }}
                  className="absolute bottom-28 md:bottom-32 left-1/2 -translate-x-1/2 w-[90%] max-w-2xl text-center"
                >
                  <div className="inline-block rounded-2xl bg-[#0E1016]/62 px-5 py-2.5 backdrop-blur-md shadow-card">
                    {activeScene.speaker && (
                      <span className="mr-2 text-xs font-medium text-[#A9BEDB]">
                        {activeScene.speaker}
                      </span>
                    )}
                    <span className="text-sm md:text-base leading-relaxed text-[#F1F3F6] tracking-wide">
                      {activeScene.text}
                    </span>
                  </div>
                </motion.div>
              )}
            </div>

            {source && !source.demo && !playbackError && prefs.danmakuEnabled &&
              <DanmakuLayer key={playKey} video={videoRef} seriesId={drama.id} episode={episode} prefs={prefs} status={setDmStatus}/>}
            {isDemoMedia && prefs.danmakuEnabled && !cleanMode && !isBuffering && (
              <div className="pointer-events-none absolute inset-x-0 top-14 h-36 overflow-hidden">
                {drama.danmaku.map((text, idx) => (
                  <div
                    key={`${drama.id}-dm-${idx}`}
                    className="danmaku-item absolute whitespace-nowrap text-xs md:text-sm font-medium text-[#F1F3F6]/78 drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]"
                    style={{
                      top: `${(idx % 3) * 34 + 6}px`,
                      animationDuration: `${14 + (idx % 4) * 3.5}s`,
                      animationDelay: `${idx * -2.8}s`,
                      animationPlayState: isPlaying ? 'running' : 'paused',
                    }}
                  >
                    {text}
                  </div>
                ))}
              </div>
            )}

            {/* Buffering Shimmer State */}
            <AnimatePresence>
              {isBuffering && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.22 }}
                  className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#0D0E12]/55 backdrop-blur-sm"
                >
                  <div className="relative h-11 w-11">
                    <span className="absolute inset-0 rounded-full border-2 border-white/12" />
                    <span className="absolute inset-0 rounded-full border-2 border-transparent border-t-[#ECEEF2] animate-spin" />
                  </div>
                  <span className="mt-3 text-xs tracking-[0.18em] text-[#DCE1EA]/80">
                    正在进入第 {episode} 集
                  </span>
                </motion.div>
              )}
            </AnimatePresence>

            {source && !playbackError && !isPlaying && !isBuffering && (
              <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#12141B]/58 backdrop-blur-xl shadow-cinema transition-transform group-hover:scale-105">
                  <Play className="h-7 w-7 text-[#F4F6FA] fill-[#F4F6FA] ml-1" />
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Top-left floating back button (only when entered from another page) */}
        {backLabel && onBack && (
          <div
            className={`absolute top-5 left-5 z-20 flex items-center transition-opacity duration-300 ${
              cleanMode ? 'opacity-0 pointer-events-none' : 'opacity-100'
            }`}
          >
            <button
              onClick={onBack}
              className="stage-pill flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium transition-all cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{backLabel}</span>
            </button>
          </div>
        )}

        {/* Top-right floating controls */}
        <div className="absolute top-5 right-5 z-20 flex items-center gap-2">
          <button
            onClick={() => setCleanMode((c) => !c)}
            title={cleanMode ? '退出清屏' : '沉浸清屏'}
            className="stage-pill flex h-9 items-center gap-1.5 rounded-full px-3 text-xs transition-colors cursor-pointer"
          >
            {cleanMode ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            <span className="hidden md:inline">{cleanMode ? '显示信息' : '清屏'}</span>
          </button>

          <button
            onClick={() => {
              setDrawerOpen(true);
              setMobileDrawerOpen(!wide);
              setDrawerTab('episodes');
            }}
            className={`stage-pill h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-medium transition-all cursor-pointer ${
              drawerOpen ? 'flex lg:hidden' : 'flex'
            }`}
          >
            <PanelRightOpen className="h-3.5 w-3.5" />
            <span>选集</span>
          </button>
        </div>

        {/* Vertical drama switcher */}
        {!cleanMode && (queue.length > 1 || (homeFeed && moreRecommendations)) && (
          <div className="absolute left-5 top-1/2 -translate-y-1/2 z-20 hidden lg:flex flex-col items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
            <button
              onClick={() => switchDramaByOffset(-1)}
              title="上一部短剧 (↑)"
              className="stage-pill flex h-10 w-10 items-center justify-center rounded-full hover:scale-105 transition-all cursor-pointer"
            >
              <ChevronUp className="h-5 w-5" />
            </button>
            <span className="text-[10px] tracking-widest text-[#ECEEF2]/45">
              {currentIndex + 1}/{queue.length}{atFeedEnd && feedStatus === 'loading' ? '…' : ''}
            </span>
            <button
              onClick={() => switchDramaByOffset(1)}
              title="下一部短剧 (↓)"
              className="stage-pill flex h-10 w-10 items-center justify-center rounded-full hover:scale-105 transition-all cursor-pointer"
            >
              <ChevronDown className="h-5 w-5" />
            </button>
          </div>
        )}

        {/* Right Floating Interaction Rail */}
        {!cleanMode && (
          <div className={`absolute right-3 sm:right-5 z-20 flex flex-col items-center gap-2 sm:gap-4 motion-safe:transition-[bottom] duration-200 ease-out ${hidden ? 'bottom-5 group-has-[[role=group]_:focus-visible]:bottom-24' : 'bottom-24'}`}>
            <button aria-label="收藏本剧" aria-pressed={isFavorite}
              onClick={() => {
                onToggleFavorite(drama.id);
                onToast(isFavorite ? '已取消收藏' : '已加入「我的收藏」');
              }}
              className="group/btn flex flex-col items-center gap-1 cursor-pointer"
            >
              <motion.div
                whileTap={{ scale: 0.85 }}
                className={`flex h-11 w-11 items-center justify-center rounded-full backdrop-blur-xl transition-all shadow-card ${
                  isFavorite
                    ? 'bg-white/[0.18] text-white'
                    : 'bg-[#12141B]/55 text-[#E2E6EE] hover:bg-[#1E222E]/80 hover:text-white'
                }`}
              >
                <Star className={`h-5 w-5 ${isFavorite ? 'fill-[#E2C9A6] text-[#E2C9A6]' : ''}`} />
              </motion.div>
              <span className="text-[11px] font-medium text-[#ECEEF2]/80 drop-shadow">
                {drama.collectCount === '—' ? (isFavorite ? '已收藏' : '收藏') : drama.collectCount}
              </span>
            </button>

            <button aria-label="喜欢本剧" aria-pressed={isLiked}
              onClick={() => onToggleLike(drama.id)}
              className="group/btn flex flex-col items-center gap-1 cursor-pointer">
              <motion.div whileTap={{scale:0.85}}
                className="flex h-11 w-11 items-center justify-center rounded-full bg-[#12141B]/55 text-[#E2E6EE] backdrop-blur-xl">
                <Heart className={'h-5 w-5 '+(isLiked?'fill-current text-[#ed7687]':'')} />
              </motion.div>
              <span className="text-[11px] font-medium text-[#ECEEF2]/80 drop-shadow">{isLiked?'已喜欢':'喜欢'}</span>
            </button>

            <button aria-label="打开剧评"
              onClick={() => {
                setDrawerOpen(true);
                setMobileDrawerOpen(!wide);
                setDrawerTab('comments');
              }}
              className="group/btn flex flex-col items-center gap-1 cursor-pointer"
            >
              <motion.div
                whileTap={{ scale: 0.85 }}
                className="flex h-11 w-11 items-center justify-center rounded-full bg-[#12141B]/55 text-[#E2E6EE] backdrop-blur-xl hover:bg-[#1E222E]/80 hover:text-white transition-all shadow-card"
              >
                <MessageCircle className="h-5 w-5" />
              </motion.div>
              <span className="text-[11px] font-medium text-[#ECEEF2]/80 drop-shadow">
                {isDemoMedia ? drama.commentCount + customComments.length : '剧评'}
              </span>
            </button>

            <button
              onClick={() => onOpenDetail(drama.id)}
              className="group/btn flex flex-col items-center gap-1 cursor-pointer"
            >
              <motion.div
                whileTap={{ scale: 0.85 }}
                className="flex h-11 w-11 items-center justify-center rounded-full bg-[#12141B]/55 text-[#E2E6EE] backdrop-blur-xl hover:bg-[#1E222E]/80 hover:text-white transition-all shadow-card"
              >
                <Info className="h-5 w-5" />
              </motion.div>
              <span className="text-[11px] font-medium text-[#ECEEF2]/80 drop-shadow">详情</span>
            </button>
          </div>
        )}

        {/* Bottom-left Drama Identity Overlay (Clean — no redundant episode button) */}
        {!cleanMode && (
          <div className={`absolute left-4 right-20 sm:left-6 z-20 max-w-md md:max-w-lg motion-safe:transition-[bottom] duration-200 ease-out ${hidden ? 'bottom-5 group-has-[[role=group]_:focus-visible]:bottom-20' : 'bottom-20'}`}>
            <button
              onClick={() => onOpenDetail(drama.id)}
              className="group/title text-left cursor-pointer"
            >
              <h1 className="text-lg md:text-xl font-semibold text-[#F4F6FA] group-hover/title:text-white transition-colors drop-shadow">
                {drama.title}
              </h1>
            </button>

            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="rounded-md bg-white/[0.12] px-2 py-0.5 text-[11px] font-medium text-[#F1F3F6] backdrop-blur-md">
                {drama.rating ? drama.rating+' 分' : '暂无评分'}
              </span>
              {!isDemoMedia && drama.heat !== '—' && <span className="rounded-md bg-white/10 px-2 py-0.5 text-[11px] text-white">{drama.heat}次播放</span>}
              {drama.tags.slice(0, 4).map((tag) => (
                <span
                  key={tag}
                  className="rounded-md bg-white/[0.07] px-2 py-0.5 text-[11px] text-[#DCE1EA]/80 backdrop-blur-md"
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Bottom Cinema Control Bar */}
        <div ref={bar} role="group" aria-label="播放控制" onFocusCapture={wake}
          className={`absolute inset-x-0 bottom-0 z-20 px-2 sm:px-5 pb-4 pt-8 bg-gradient-to-t from-[#0D0E12]/95 via-[#0D0E12]/62 to-transparent transition-opacity duration-200 ${hidden?'opacity-0 pointer-events-none has-[:focus-visible]:opacity-100':'opacity-100'}`}>
          {/* Interactive Porcelain Scrubber */}
          <div
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              setHoverProgress(Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)));
            }}
            onMouseLeave={() => setHoverProgress(null)}
            className="relative mb-3 h-4 flex items-center cursor-pointer group/bar"
          >
            <div className="relative h-1 group-hover/bar:h-1.5 w-full rounded-full bg-white/15 transition-all overflow-hidden">
              <div
                className="absolute inset-y-0 left-0 rounded-full bg-white/15"
                style={{ width: `${buffered * 100}%` }}
              />
              <div
                className="absolute inset-y-0 left-0 rounded-full bg-[#F1F3F6]"
                style={{ width: `${progressRatio * 100}%` }}
              />
            </div>

            <div
              className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-3.5 w-3.5 rounded-full bg-white shadow-card opacity-0 group-hover/bar:opacity-100 transition-opacity"
              style={{ left: `${progressRatio * 100}%` }}
            />

            <input
              type="range" aria-label="播放进度"
              aria-valuetext={formatDuration(currentTime) + ' / ' + formatDuration(duration)}
              min={0} max={Math.max(0, duration)} step={0.1}
              value={Math.min(currentTime, duration)}
              onChange={(e) => seek(e.currentTarget.valueAsNumber)}
              disabled={duration <= 0}
              className="absolute inset-0 z-10 m-0 h-full w-full cursor-pointer opacity-0 focus-visible:opacity-100"
            />
            {hoverProgress !== null && (
              <div
                className="pointer-events-none absolute -top-7 -translate-x-1/2 rounded-lg bg-[#1A1D26]/95 px-2 py-0.5 text-[11px] font-medium text-[#F1F3F6] shadow-card"
                style={{ left: `${hoverProgress * 100}%` }}
              >
                {formatDuration(hoverProgress * duration)}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-1 sm:gap-3">
            <div className="flex items-center gap-0 sm:gap-3.5">
              <button
                onClick={togglePlay}
                disabled={!selectedPlayable}
                aria-label={!selectedPlayable ? "暂无片源" : playbackError ? "重试播放" : isPlaying ? "暂停" : "播放"}
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#F1F3F6] hover:bg-white/10 transition-colors cursor-pointer"
              >
                {isPlaying ? (
                  <Pause className="h-4 w-4 fill-current" />
                ) : (
                  <Play className="h-4 w-4 fill-current ml-0.5" />
                )}
              </button>

              <button
                disabled={episode < drama.totalEpisodes ? !upcomingPlayable : queue.length <= 1 && !(homeFeed && moreRecommendations)}
                onClick={() => {
                  if (episode < drama.totalEpisodes) {
                    onSelectEpisode(episode + 1);
                  } else {
                    switchDramaByOffset(1);
                  }
                }}
                title={episode < drama.totalEpisodes && !upcomingPlayable ? '下一集暂无片源' : '下一集'}
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#DCE1EA] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <SkipForward className="h-4 w-4 fill-current" />
              </button>

              <span className="hidden min-[500px]:inline whitespace-nowrap text-[10px] sm:text-xs tabular-nums text-[#989EA9]">
                <span className="text-[#ECEEF2]">{formatDuration(currentTime)}</span>
                <span className="mx-1 opacity-40">/</span>
                <span>{formatDuration(duration)}</span>
              </span>
            </div>

            <div className="flex items-center gap-0.5 sm:gap-2 md:gap-3">
              <button title="弹幕 (D)" aria-pressed={prefs.danmakuEnabled}
                className="text-xs rounded-lg px-0.5 sm:px-1.5 py-1 cursor-pointer text-white/55 aria-pressed:text-[#ecd29f] aria-pressed:bg-white/10"
                onClick={()=>onUpdatePrefs({danmakuEnabled:!prefs.danmakuEnabled})}>弹幕</button>
              <button aria-label="弹幕设置" title="弹幕设置" aria-expanded={dmOpen}
                onClick={()=>{setDmOpen(x=>!x);setMenu(null)}}
                className="p-1.5 cursor-pointer text-white/80 hover:text-white"><SlidersHorizontal size={16}/></button>
              {dmOpen && <DanmakuSettings prefs={prefs} update={onUpdatePrefs} status={dmStatus}/>}

              {(['quality', 'speed'] as const).map(kind => {
                const quality = kind === 'quality';
                if (quality && isDemoMedia) return null;
                const value = quality ? prefs.quality : prefs.playbackRate;
                const label = quality ? prefs.quality : value === 1 ? '倍速' : value + 'x';
                return (
                  <div key={kind} className="relative">
                    <button
                      aria-label={(quality ? '清晰度 ' : '播放速度 ') + label}
                      title={quality ? '优先清晰度' : '播放速度'}
                      aria-expanded={menu === kind}
                      onClick={() => {
                        setDmOpen(false);
                        setMenu(menu === kind ? null : kind);
                      }}
                      className="whitespace-nowrap rounded-lg bg-white/[0.06] hover:bg-white/[0.12] px-1 sm:px-2.5 py-1 text-xs tabular-nums text-[#E2E6EE] transition-colors cursor-pointer"
                    >
                      {label}
                    </button>
                    <AnimatePresence>
                      {menu === kind && (
                        <motion.div
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: 6 }}
                          className="stage-popover absolute bottom-10 right-0 w-24 rounded-2xl p-1.5 z-30"
                        >
                          {(quality ? QUALITIES : SPEEDS).map(option => (
                            <button key={option} aria-pressed={value === option}
                              onClick={() => {
                                setMenu(null);
                                if (value === option) return;
                                if (typeof option === 'number') {
                                  onUpdatePrefs({ playbackRate: option });
                                  return;
                                }
                                const v = videoRef.current;
                                if (v && v.readyState >= 1) {
                                  resume.current = { episodeKey, time: v.currentTime, paused: v.paused };
                                }
                                onUpdatePrefs({ quality: option });
                              }}
                              className="flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-xs tabular-nums transition-colors cursor-pointer text-[#B5BBC7] hover:bg-white/[0.06] aria-pressed:bg-white/[0.13] aria-pressed:text-white aria-pressed:font-medium"
                            >
                              {typeof option === 'number' ? option + 'x' : option}
                              {value === option && <Check className="h-3 w-3" />}
                            </button>
                          ))}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}

              {/* Volume */}
              <div
                className="relative flex items-center"
                onMouseEnter={() => setShowVolumeSlider(true)}
                onMouseLeave={() => setShowVolumeSlider(false)}
              >
                <button
                  onClick={() => onUpdatePrefs({ muted: !prefs.muted })}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-[#DCE1EA] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  {prefs.muted || prefs.volume === 0 ? (
                    <VolumeX className="h-4 w-4" />
                  ) : (
                    <Volume2 className="h-4 w-4" />
                  )}
                </button>
                <AnimatePresence>
                  {showVolumeSlider && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 4 }}
                      className="stage-popover absolute bottom-10 left-1/2 -translate-x-1/2 rounded-2xl px-3 py-3 z-30 flex flex-col items-center gap-2"
                    >
                      <span className="text-[10px] tabular-nums text-[#ECEEF2]">
                        {prefs.muted ? 0 : Math.round(prefs.volume * 100)}%
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={prefs.muted ? 0 : prefs.volume}
                        onChange={(e) =>
                          onUpdatePrefs({
                            volume: Number(e.target.value),
                            muted: Number(e.target.value) === 0,
                          })
                        }
                        className="h-1 w-20 accent-[#ECEEF2] cursor-pointer"
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {document.pictureInPictureEnabled && <button title={pip?'退出画中画':'画中画'} aria-pressed={pip}
                disabled={!source||!duration} onClick={togglePip}
                className="p-1.5 text-white/85 hover:text-white aria-pressed:text-[#ecd29f] cursor-pointer disabled:opacity-40">
                <PictureInPicture2 size={18}/>
              </button>}
              {/* Fullscreen */}
              <button
                onClick={handleFullscreen}
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#DCE1EA] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                {isFullscreen ? (
                  <Minimize2 className="h-4 w-4" />
                ) : (
                  <Maximize2 className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Floating Right Cinema Drawer */}
      <AnimatePresence initial={false}>
        {drawerOpen && wide && (
          <motion.aside
            initial={{ opacity: 0, width: 0, x: 24 }}
            animate={{ opacity: 1, width: 356, x: 0 }}
            exit={{ opacity: 0, width: 0, x: 24 }}
            transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 hidden lg:flex h-full shrink-0 overflow-hidden"
          >
            <div className="glass-panel flex h-full w-[356px] flex-col rounded-[26px] p-5 overflow-hidden transition-colors duration-300">
              {/* Drawer Header Tabs */}
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-1 rounded-full bg-subtle p-1">
                  {(
                    [
                      { id: 'episodes', label: '选集' },
                      { id: 'comments', label: isDemoMedia ? '热评' : '剧评' },
                      { id: 'recommend', label: '推荐' },
                      { id: 'seasons', label: '相关' },
                    ] as const
                  ).map((tab) => {
                    const active = drawerTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        onClick={() => setDrawerTab(tab.id)}
                        className={`relative rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                          active
                            ? 'text-[var(--pill-active-ink)]'
                            : 'text-ink-secondary hover:text-ink-strong'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="playerDrawerTab"
                            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                            className="absolute inset-0 rounded-full pill-active-cinema"
                          />
                        )}
                        <span className="relative z-10">{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                <button
                  onClick={() => setDrawerOpen(false)}
                  title="收起侧栏"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-subtle hover-bg-subtle text-ink-secondary hover:text-ink-strong transition-colors cursor-pointer"
                >
                  <PanelRightClose className="h-4 w-4" />
                </button>
              </div>

              {/* Tab Content */}
              <div key={drawerTab} className="flex-1 min-h-0 overflow-y-auto pr-1">
                {drawerTab === 'episodes' && (
                  <div className="flex flex-col gap-5">
                    <div
                      onClick={() => onOpenDetail(drama.id)}
                      className="group/info flex gap-3.5 rounded-2xl bg-subtle hover-bg-subtle p-3 transition-colors cursor-pointer"
                    >
                      <CinemaPoster
                        drama={drama}
                        variant="thumb"
                        className="h-24 w-[68px] shrink-0 rounded-xl shadow-card"
                      />
                      <div className="min-w-0 flex-1 flex flex-col justify-between">
                        <div>
                          <h3 className="text-sm font-semibold text-ink-strong group-hover/info:text-accent-mist transition-colors line-clamp-2 leading-snug">
                            {drama.title}
                          </h3>
                          <div className="mt-1.5 flex items-center gap-2 text-[11px] text-ink-secondary">
                            <span className="text-ink font-medium">{drama.rating ? drama.rating+' 分' : '暂无评分'}</span>
                            {drama.sourceStatusKnown !== false && <span>{drama.status}</span>}
                            <span>{drama.totalEpisodes}集</span>
                          </div>
                        </div>
                        <p className="text-[11px] text-ink-muted line-clamp-2 leading-relaxed mt-1">
                          {drama.synopsis}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between rounded-2xl bg-subtle px-3.5 py-2.5">
                      <div className="flex items-center gap-2 text-xs text-ink">
                        <Sparkles className="h-3.5 w-3.5 text-accent-mist" />
                        <span>自动连播下一集</span>
                      </div>
                      <button
                        onClick={() => onUpdatePrefs({ autoPlayNext: !prefs.autoPlayNext })}
                        style={{
                          background: prefs.autoPlayNext
                            ? 'var(--accent-switch)'
                            : 'var(--bg-track)',
                        }}
                        className="relative h-5 w-9 rounded-full transition-colors cursor-pointer"
                      >
                        <span
                          style={{ background: 'var(--accent-knob)' }}
                          className={`absolute top-0.5 h-4 w-4 rounded-full shadow-sm transition-transform ${
                            prefs.autoPlayNext ? 'left-[18px]' : 'left-0.5'
                          }`}
                        />
                      </button>
                    </div>

                    <div>
                <EpisodeRanges ranges={epRanges} index={epRangeIndex} select={setEpRangeIndex}/>

                      <div className="grid grid-cols-5 gap-2">
                        {Array.from(
                          { length: activeRange.end - activeRange.start + 1 },
                          (_, i) => activeRange.start + i
                        ).map((epNum) => {
                          const isCurrent = epNum === episode;
                          const watchedBefore = (history[drama.id]?.episode ?? 0) > epNum;
                          return (
                            <motion.button
                              key={epNum}
                              whileTap={{ scale: 0.92 }}
                              disabled={!canPlayEpisode(drama, epNum)}
                              title={canPlayEpisode(drama, epNum) ? undefined : '此集暂无片源'}
                              onClick={() => onSelectEpisode(epNum)}
                              className={`relative flex h-11 items-center justify-center rounded-xl text-xs font-medium tabular-nums transition-all cursor-pointer disabled:opacity-35 disabled:cursor-default ${
                                isCurrent
                                  ? 'btn-primary-cinema font-semibold'
                                  : watchedBefore
                                    ? 'bg-subtle text-ink-muted hover-bg-subtle hover:text-ink-strong'
                                    : 'bg-subtle hover-bg-subtle text-ink hover:text-ink-strong'
                              }`}
                            >
                              {isCurrent ? (
                                <span className="flex items-end gap-0.5 h-3.5">
                                  <span
                                    style={{ background: 'var(--btn-primary-ink)' }}
                                    className="w-0.5 h-full rounded-full origin-bottom animate-eq-1"
                                  />
                                  <span
                                    style={{ background: 'var(--btn-primary-ink)' }}
                                    className="w-0.5 h-full rounded-full origin-bottom animate-eq-2"
                                  />
                                  <span
                                    style={{ background: 'var(--btn-primary-ink)' }}
                                    className="w-0.5 h-full rounded-full origin-bottom animate-eq-3"
                                  />
                                </span>
                              ) : (
                                epNum
                              )}
                            </motion.button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {drawerTab === 'comments' && !isDemoMedia && <RoomDiscussion key={drama.id} dramaId={drama.id}/>}
                {drawerTab === 'comments' && isDemoMedia && (
                  <div className="flex flex-col gap-3 pb-2">
                    {!allComments.length && <p className="px-3 py-4 text-sm text-ink-muted">暂无评论</p>}
                    {allComments.map((c) => {
                      const likedC = Boolean(likedCommentIds[c.id]);
                      return (
                        <div
                          key={c.id}
                          className="rounded-2xl bg-subtle hover-bg-subtle p-3.5 transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-elevated text-[11px] font-semibold text-ink-strong">
                                {c.author.slice(0, 1)}
                              </span>
                              <span className="text-xs font-medium text-ink-strong truncate">
                                {c.author}
                              </span>
                              {c.episodeTag && (
                                <span className="rounded-md bg-chip px-1.5 py-0.5 text-[10px] text-ink-secondary">
                                  {c.episodeTag}
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] text-ink-muted shrink-0">{c.time}</span>
                          </div>
                          <p className="text-xs leading-relaxed text-ink">{c.content}</p>
                          <div className="mt-2.5 flex justify-end">
                            <button
                              onClick={() =>
                                setLikedCommentIds((prev) => ({
                                  ...prev,
                                  [c.id]: !prev[c.id],
                                }))
                              }
                              className={`flex items-center gap-1 text-[11px] transition-colors cursor-pointer ${
                                likedC ? 'text-ink-strong' : 'text-ink-secondary hover:text-ink-strong'
                              }`}
                            >
                              <ThumbsUp className={`h-3 w-3 ${likedC ? 'fill-[var(--accent-mist)] text-accent-mist' : ''}`} />
                              <span className="tabular-nums">{c.likes + (likedC ? 1 : 0)}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {(drawerTab === 'recommend' || showSeasons) && (
                  <div className="flex flex-col gap-3">
                    {showSeasons && (
                      <div className="empty:hidden py-5 text-center text-xs text-ink-muted" role="status">
                        {seasons.status === 'loading' && '正在查找其他季…'}
                        {(seasons.status === 'error' || seasons.status === 'missing') && (
                          <button className="rounded-xl bg-subtle px-4 py-2 text-ink" onClick={seasons.retry}>加载失败，点击重试</button>
                        )}
                        {(seasons.status === 'ready' || seasons.status === 'idle') && !seasons.dramas.length && '暂无其他可播放的季'}
                      </div>
                    )}
                    {(showSeasons ? seasons.dramas : recommendedDramas).map((item) => (
                      <div
                        key={item.id}
                        onClick={() => {
                          setSlideDirection(1);
                          if (showSeasons) setDrawerTab('episodes');
                          onSelectDrama(item.id, preferredEpisode(item, history[item.id]?.episode ?? 1) ?? 1);
                        }}
                        className="group/rec flex gap-3 rounded-2xl bg-subtle hover-bg-subtle p-2.5 transition-all cursor-pointer"
                      >
                        <CinemaPoster
                          drama={item}
                          variant="thumb"
                          className="h-24 w-[68px] shrink-0 rounded-xl shadow-card group-hover/rec:scale-[1.02] transition-transform"
                        />
                        <div className="min-w-0 flex-1 flex flex-col justify-between py-0.5">
                          <div>
                            <h4 className="text-xs font-semibold text-ink-strong group-hover/rec:text-accent-mist transition-colors line-clamp-2 leading-snug">
                              {item.title}
                            </h4>
                            <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-ink-secondary">
                              <Flame className="h-3 w-3 text-accent-mist" />
                              <span>{item.playCount !== undefined ? item.heat+'次播放' : item.heat}</span>
                              {showSeasons && item.seasonNumber ? (
                                <span>· 第 {item.seasonNumber} 季</span>
                              ) : item.genres[0] && <span>· {item.genres[0]}</span>}
                            </div>
                          </div>
                          <span className="text-[11px] text-ink-muted">
                            全 {item.totalEpisodes} 集 · 立即切换
                          </span>
                        </div>
                      </div>
                    ))}
                    {!showSeasons && feedStatus !== 'loading' && moreRecommendations && <button type="button" className="rounded-xl bg-subtle py-3 text-xs text-ink" onClick={moreRecommendations}>
                      {feedStatus === 'error' ? '加载失败，重试' : '更多推荐'}
                    </button>}
                    {!showSeasons && feedStatus === 'loading' && <span className="text-xs text-ink-muted">加载中…</span>}
                  </div>
                )}
              </div>

            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Mobile / Tablet Slide-Up Cinema Sheet */}
      <AnimatePresence>
        {mobileDrawerOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileDrawerOpen(false)}
            className="lg:hidden fixed inset-0 z-50 bg-black/45 backdrop-blur-sm flex items-end"
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-panel w-full max-h-[72vh] rounded-t-[28px] p-5 flex flex-col"
            >
              <div
                className="mx-auto mb-4 h-1 w-10 rounded-full"
                style={{ background: 'var(--bg-track)' }}
              />
              <div className="flex items-center justify-between mb-4">
                <span className="text-sm font-semibold text-ink-strong">
                  {drawerTab === 'comments' ? '剧评' : '选集'} · {drama.shortTitle}
                </span>
                <button
                  onClick={() => setMobileDrawerOpen(false)}
                  className="rounded-full bg-subtle px-3 py-1 text-xs text-ink-secondary cursor-pointer"
                >
                  收起
                </button>
              </div>
              {drawerTab === 'comments' && !isDemoMedia ? (
                <div className="min-h-0 h-[54dvh]"><RoomDiscussion key={drama.id} dramaId={drama.id}/></div>
              ) : <div className="overflow-y-auto flex-1 pr-1">
                <EpisodeRanges ranges={epRanges} index={epRangeIndex} select={setEpRangeIndex}/>

                <div className="grid grid-cols-5 sm:grid-cols-8 gap-2 pb-4">
                  {Array.from(
                    { length: activeRange.end - activeRange.start + 1 },
                    (_, i) => activeRange.start + i
                  ).map((epNum) => {
                    const isCurrent = epNum === episode;
                    return (
                      <button
                        key={epNum}
                        disabled={!canPlayEpisode(drama, epNum)}
                        title={canPlayEpisode(drama, epNum) ? undefined : '此集暂无片源'}
                        onClick={() => {
                          onSelectEpisode(epNum);
                          setMobileDrawerOpen(false);
                        }}
                        className={`flex h-11 items-center justify-center rounded-xl text-xs font-medium tabular-nums cursor-pointer disabled:opacity-35 disabled:cursor-default ${
                          isCurrent
                            ? 'btn-primary-cinema font-semibold'
                            : 'bg-subtle text-ink'
                        }`}
                      >
                        {epNum}
                      </button>
                    );
                  })}
                </div>
              </div>}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
