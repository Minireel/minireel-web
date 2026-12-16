import { audienceLabel } from '../hooks/useCatalog';
import { RoomDiscussion } from './RoomDiscussion';
import { useRemoteCatalog, catalogPath, useCoreCatalogPage, useCatalogRuntime, canPlayEpisode, preferredEpisode, isDesignPreview, useCatalogDramas } from '../hooks/useCatalog';
import React, { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Play,
  Star,
  Heart,
  Share2,
  Flame,
  Film,
  Sparkles,
} from 'lucide-react';
import { Drama } from '../data/dramas';
import { WatchRecord } from '../hooks/useCinemaState';
import { CinemaPoster } from './CinemaPoster';
import { DramaPosterCard } from './CategoryView';

interface DetailViewProps {
  drama: Drama;
  metadataStatus?: string;
  onRetryMetadata?: () => void;
  backLabel: string;
  onBack: () => void;
  watchRecord?: WatchRecord;
  isFavorite: boolean;
  favorites: string[];
  onToggleFavorite: (dramaId: string) => void;
  onPlayEpisode: (dramaId: string, episode: number) => void;
  onOpenDetail: (dramaId: string) => void;
  onToast: (msg: string) => void;
}

export const DetailView: React.FC<DetailViewProps> = ({
  drama,
  metadataStatus,
  onRetryMetadata,
  backLabel,
  onBack,
  watchRecord,
  isFavorite,
  favorites,
  onToggleFavorite,
  onPlayEpisode,
  onOpenDetail,
  onToast,
}) => {
  const dramas = useCatalogDramas();
  const [rangeIndex, setRangeIndex] = useState(0);

  const epRanges = useMemo(() => {
    const res: { start: number; end: number; label: string }[] = [];
    for (let s = 1; s <= drama.totalEpisodes; s += 30) {
      const e = Math.min(s + 29, drama.totalEpisodes);
      res.push({ start: s, end: e, label: `${s}-${e} 集` });
    }
    return res;
  }, [drama.totalEpisodes]);

  const activeRange = epRanges[rangeIndex] ?? epRanges[0];

  const runtime = useCatalogRuntime();
  const core = runtime.provider === 'core' && /^\d+$/.test(drama.id);
  const creators = useRemoteCatalog<{credits:{role:string;names:string[]}[]}>(runtime.session,core,catalogPath('creators',{id:drama.id}));
  const related = useCoreCatalogPage(core ? catalogPath('related',{id:drama.id}) : null);
  const relatedDramas = useMemo(() => {
    if (core) return related.dramas;
    return dramas.filter((d) => d.id !== drama.id)
      .sort((a, b) => {
        const aMatch = a.genres.filter((g) => drama.genres.includes(g)).length;
        const bMatch = b.genres.filter((g) => drama.genres.includes(g)).length;
        return bMatch - aMatch || b.heatValue - a.heatValue;
      })
      .slice(0, 6);
  }, [core, related.dramas, dramas, drama]);

  const resumeEp = preferredEpisode(drama, watchRecord?.episode ?? 1);
  const resumesSaved = resumeEp !== undefined && resumeEp === watchRecord?.episode;

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 10 }}
      transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
      className="relative min-h-full w-full pb-28 overflow-hidden"
    >
      {/* Immersive Ambient Hero Backdrop */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[560px] overflow-hidden -z-10">
        <div
          className="absolute inset-0 scale-110 blur-[120px] opacity-22"
          style={{
            background: `radial-gradient(circle at 28% 35%, ${drama.palette.glow} 0%, ${drama.palette.bgMid} 42%, transparent 75%), radial-gradient(circle at 75% 25%, #7D95B844 0%, transparent 60%)`,
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, var(--hero-fade-top) 0%, var(--hero-fade-mid) 58%, var(--hero-fade-end) 100%)',
          }}
        />
      </div>

      <div className="max-w-[1260px] mx-auto px-5 md:px-10 pt-24">
        <button
          onClick={onBack}
          className="glass-pill mb-8 inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium text-ink-secondary hover:text-ink-strong transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>{backLabel}</span>
        </button>

        <section className="flex flex-col md:flex-row gap-8 md:gap-11 items-start">
          <div className="relative w-56 sm:w-64 md:w-72 shrink-0 self-center md:self-start aspect-[2/3] rounded-[26px] overflow-hidden shadow-cinema">
            <CinemaPoster drama={drama} variant="card" className="h-full w-full" />
            {drama.sourceFormatKnown !== false && <div className="absolute top-3.5 left-3.5 rounded-full bg-[#0E1016]/55 px-3 py-1 text-[11px] font-medium text-[#ECEEF2] backdrop-blur-md">
              {drama.format}
            </div>}
          </div>

          <div className="flex-1 min-w-0 flex flex-col justify-between pt-1">
            <div>
              <div className="flex flex-wrap items-center gap-2.5 text-xs">
                <span className="inline-flex items-center gap-1 rounded-full bg-chip px-3 py-1 font-semibold text-ink-strong">
                  <Star className="h-3.5 w-3.5 fill-[#C8A46B] text-[#C8A46B]" />
                  {drama.rating ? `${drama.rating} 分` : '暂无评分'}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-subtle px-3 py-1 text-accent-mist">
                  <Flame className="h-3.5 w-3.5" />
                  {audienceLabel(drama)}
                </span>
                <span className="rounded-full bg-subtle px-3 py-1 text-ink-secondary">
                  {[drama.year || null, drama.sourceStatusKnown === false ? null : drama.status, `全 ${drama.totalEpisodes} 集`].filter(Boolean).join(' · ')}
                </span>
              </div>

              <h1 className="mt-4 font-display text-2xl sm:text-3xl md:text-4xl font-semibold leading-snug text-ink-strong">
                {drama.title}
              </h1>

              {drama.tagline && <p className="mt-2.5 text-sm md:text-base text-accent-mist font-light tracking-wide">
                “{drama.tagline}”
              </p>}

              <div className="mt-4 flex flex-wrap gap-2">
                {drama.genres.map((g) => (
                  <span
                    key={g}
                    className="rounded-full bg-chip px-3 py-1 text-xs text-ink"
                  >
                    {g}
                  </span>
                ))}
                {drama.tags.filter(t=>!drama.genres.some(g=>g===t)).map((t) => (
                  <span
                    key={t}
                    className="rounded-full bg-subtle px-3 py-1 text-xs text-ink-secondary"
                  >
                    #{t}
                  </span>
                ))}
              </div>

              {creators.data?.credits.map(({role,names})=>(
                <p key={role} className="mt-3 text-xs leading-5 text-ink">
                  <span className="text-ink-muted mr-2">{role}</span>{names.join(' / ')}
                </p>
              ))}
              {(drama.cast.length > 0 || drama.director !== "—") && <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-xs text-ink-secondary">
                <div>
                  <span className="text-ink-muted mr-2">导演</span>
                  <span className="text-ink">{drama.director}</span>
                </div>
                <div>
                  <span className="text-ink-muted mr-2">领衔主演</span>
                  <span className="text-ink">{drama.cast.join(' / ')}</span>
                </div>
              </div>}

              <p className="mt-5 text-sm leading-7 text-ink-secondary max-w-2xl">
                {drama.synopsis || (metadataStatus === 'loading' ? '正在加载简介…' : '暂无简介')}
              </p>
            </div>

            {metadataStatus === 'error' && <p role="status" className="mt-3 text-xs text-ink-muted">
              暂时无法更新详情，现显示已加载的信息。
              <button type="button" className="ml-2 text-accent-mist" onClick={onRetryMetadata}>重试</button>
            </p>}
            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <motion.button
                whileTap={{ scale: 0.96 }}
                disabled={resumeEp === undefined}
                onClick={() => { if (resumeEp !== undefined) onPlayEpisode(drama.id, resumeEp); }}
                className="btn-primary-cinema inline-flex items-center gap-2.5 rounded-full px-8 py-3.5 text-sm font-semibold transition-all cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>
                  {resumeEp === undefined ? '暂无片源' : `${resumesSaved ? '继续观看' : '立即播放'} · 第 ${resumeEp} 集`}
                </span>
              </motion.button>

              <motion.button
                whileTap={{ scale: 0.95 }}
                onClick={() => {
                  onToggleFavorite(drama.id);
                  onToast(isFavorite ? '已取消收藏' : '已加入「我的收藏」');
                }}
                className={`inline-flex items-center gap-2 rounded-full px-5 py-3.5 text-sm font-medium transition-all cursor-pointer ${
                  isFavorite
                    ? 'bg-chip text-ink-strong'
                    : 'bg-subtle hover-bg-subtle text-ink-secondary hover:text-ink-strong'
                }`}
              >
                <Star className={`h-4 w-4 ${isFavorite ? 'fill-[#C8A46B] text-[#C8A46B]' : ''}`} />
                <span>{isFavorite ? '已收藏' : '收藏追剧'}</span>
              </motion.button>

              {isDesignPreview && <button
                onClick={() => {
                  navigator.clipboard?.writeText(window.location.href).catch(() => {});
                  onToast(`已复制《${drama.shortTitle}》放映链接`);
                }}
                className="flex h-12 w-12 items-center justify-center rounded-full bg-subtle hover-bg-subtle text-ink-secondary hover:text-ink-strong transition-colors cursor-pointer"
                title="复制链接"
              >
                <Share2 className="h-4 w-4" />
              </button>}
            </div>
          </div>
        </section>

        {/* Full Episode Matrix */}
        <section className="mt-12 rounded-[28px] bg-surface p-6 md:p-8 shadow-cinema">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div className="flex items-center gap-2.5">
              <Film className="h-4 w-4 text-accent-mist" />
              <h2 className="text-base md:text-lg font-semibold text-ink-strong">
                选集目录
              </h2>
              <span className="text-xs text-ink-muted">
                全 {drama.totalEpisodes} 集
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {epRanges.map((r, idx) => (
                <button
                  key={r.label}
                  onClick={() => setRangeIndex(idx)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                    rangeIndex === idx
                      ? 'btn-primary-cinema font-semibold'
                      : 'bg-subtle hover-bg-subtle text-ink-secondary hover:text-ink-strong'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-5 sm:grid-cols-8 md:grid-cols-10 gap-2.5">
            {Array.from(
              { length: activeRange.end - activeRange.start + 1 },
              (_, i) => activeRange.start + i
            ).map((epNum) => {
              const isResume = watchRecord?.episode === epNum;
              const isWatched = watchRecord ? epNum < watchRecord.episode : false;
              return (
                <motion.button
                  key={epNum}
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.94 }}
                  disabled={!canPlayEpisode(drama, epNum)}
                  title={canPlayEpisode(drama, epNum) ? undefined : '此集暂无片源'}
                  onClick={() => onPlayEpisode(drama.id, epNum)}
                  className={`relative flex h-12 flex-col items-center justify-center rounded-2xl text-sm font-medium tabular-nums transition-all cursor-pointer disabled:opacity-35 disabled:cursor-default ${
                    isResume
                      ? 'btn-primary-cinema font-semibold'
                      : isWatched
                        ? 'bg-subtle text-ink-muted hover-bg-subtle hover:text-ink-strong'
                        : 'bg-subtle hover-bg-subtle text-ink hover:text-ink-strong'
                  }`}
                >
                  <span>{epNum}</span>
                  {isResume && (
                    <span className="text-[9px] font-semibold tracking-wider opacity-75">
                      上次看到
                    </span>
                  )}
                </motion.button>
              );
            })}
          </div>
        </section>

        {core && <div className="mt-10 h-[26rem] rounded-[28px] bg-surface p-5 shadow-card">
          <RoomDiscussion key={drama.id} dramaId={drama.id}/>
        </div>}
        {relatedDramas.length > 0 && <section className="mt-14">
          <div className="mb-6 flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-accent-mist" />
            <h2 className="text-base md:text-lg font-semibold text-ink-strong">
              {core ? '相关作品' : '同氛围精选推荐'}
            </h2>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-5">
            {relatedDramas.map((item, idx) => (
              <DramaPosterCard
                key={item.id}
                drama={item}
                index={idx}
                isFavorite={favorites.includes(item.id)}
                onToggleFavorite={() => onToggleFavorite(item.id)}
                onPlay={() => onPlayEpisode(item.id, 1)}
                onOpenDetail={() => onOpenDetail(item.id)}
              />
            ))}
          </div>
        </section>}
      </div>
    </motion.div>
  );
};
