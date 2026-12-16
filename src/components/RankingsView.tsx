import { audienceLabel } from '../hooks/useCatalog';
import { canPlayEpisode, preferredEpisode, catalogPath, useCatalogDramas, useCatalogRuntime, usePagedCatalog, useRemoteCatalog, type CatalogOptions } from '../hooks/useCatalog';
import { CatalogNotice } from './CatalogNotice';
import React, { useState, useMemo, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Play, Flame, Star, ChevronDown, ChevronUp } from 'lucide-react';
import {
  DramaFormat,
  FORMAT_TABS,
  RANK_BOARDS,
  RankBoardId,
} from '../data/dramas';
import { CinemaPoster } from './CinemaPoster';

interface RankingsViewProps {
  onPlayDrama: (dramaId: string, episode?: number) => void;
  onOpenDetail: (dramaId: string) => void;
}

export const RankingsView: React.FC<RankingsViewProps> = ({
  onPlayDrama,
  onOpenDetail,
}) => {
  const dramas = useCatalogDramas();
  const [boardId, setBoardId] = useState<RankBoardId>('hot');
  const [formatFilter, setFormatFilter] = useState<'全部' | DramaFormat>('全部');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const catalog = useCatalogRuntime();
  const remote = catalog.provider === 'core';
  const [type,setType] = useState('all');
  const [board,setBoard] = useState('');
  const options = useRemoteCatalog<CatalogOptions>(catalog.session, remote, catalogPath('category-options',{type}));
  const boards = remote ? (options.data?.boards ?? []).map((b,i)=>({
    id:b.id,label:b.name,accent:RANK_BOARDS[i%RANK_BOARDS.length].accent,subtitle:''
  })) : RANK_BOARDS;
  const activeBoard = boards.find(b=>b.id===(remote?board:boardId)) ?? boards[0] ??
    {id:'',label:'榜单',accent:RANK_BOARDS[0].accent,subtitle:''};
  const page = usePagedCatalog(remote && activeBoard.id ?
    catalogPath(type==='all'?'ranks':'category',{type,board:activeBoard.id}) : null);
  const loading = catalog.status === 'loading' || remote && (options.status==='loading' || page.status === 'loading');
  const retry = catalog.status === 'error' ? catalog.retry : options.status==='error' ? options.retry : page.status === 'error' ? page.retry : undefined;

  const rankedDramas = useMemo(() => {
    if (remote) return page.dramas;
    const filtered = dramas.filter((d) => {
      if (formatFilter !== '全部' && d.format !== formatFilter) return false;
      if (boardId === 'comic') return d.format === '漫剧' || d.boards.includes('comic');
      return boardId === "hot" || d.boards.includes(boardId);
    });

    return [...filtered].sort((a, b) => {
      const aIn = a.boards.includes(boardId) ? 1 : 0;
      const bIn = b.boards.includes(boardId) ? 1 : 0;
      if (aIn !== bIn) return bIn - aIn;
      if (boardId === 'rating') return b.rating - a.rating || b.heatValue - a.heatValue;
      if (boardId === 'new') return Number(Boolean(b.isNew)) - Number(Boolean(a.isNew)) || b.heatValue - a.heatValue;
      return b.heatValue - a.heatValue;
    });
  }, [remote, page.dramas, dramas, boardId, formatFilter]);

  const getRankStyle = (rank: number): React.CSSProperties => {
    if (rank === 1) return { background: 'var(--rank-1-bg)', color: 'var(--rank-1-ink)' };
    if (rank === 2) return { background: 'var(--rank-2-bg)', color: 'var(--rank-2-ink)' };
    if (rank === 3) return { background: 'var(--rank-3-bg)', color: 'var(--rank-3-ink)' };
    return { background: 'var(--rank-n-bg)', color: 'var(--rank-n-ink)' };
  };

  return (
    <div className="min-h-full w-full pb-24">
      {/* Serene Atmospheric Silk Header */}
      <section className="relative overflow-hidden pt-24 pb-12 px-5 md:px-10">
        <div
          className="pointer-events-none absolute inset-0 transition-all duration-700"
          style={{
            background: `radial-gradient(ellipse 80% 90% at 68% 18%, ${activeBoard.accent}2b 0%, transparent 72%), linear-gradient(180deg, var(--hero-fade-top) 0%, var(--hero-fade-end) 100%)`,
          }}
        />

        <svg
          viewBox="0 0 1440 360"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-45"
        >
          <defs>
            <linearGradient id="rank-silk" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor={activeBoard.accent} stopOpacity="0" />
              <stop offset="48%" stopColor={activeBoard.accent} stopOpacity="0.28" />
              <stop offset="82%" stopColor={activeBoard.accent} stopOpacity="0.08" />
              <stop offset="100%" stopColor={activeBoard.accent} stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d="M-60 250 C280 120 620 290 960 130 C1160 35 1340 90 1500 45 L1500 185 C1320 225 1120 185 920 245 C580 345 260 215 -60 305 Z"
            fill="url(#rank-silk)"
          />
          <path
            d="M-40 215 C340 165 690 250 1050 110 C1230 40 1370 60 1500 20"
            fill="none"
            stroke={activeBoard.accent}
            strokeOpacity="0.28"
            strokeWidth="1.2"
          />
        </svg>

        <div className="relative z-10 max-w-[1220px] mx-auto">
          <motion.div
            key={activeBoard.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
          >
            <span className="inline-flex items-center gap-2 rounded-full bg-chip px-3.5 py-1 text-[11px] tracking-[0.18em] text-ink-secondary backdrop-blur-md">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-mist)]" />
              MINIREEL CURATED CHARTS
            </span>
            <h1 className="mt-4 font-display text-3xl md:text-5xl font-semibold tracking-wider text-cinema-gradient">
              《MiniReel · {activeBoard.label}》
            </h1>
            <p className="mt-3 text-sm text-ink-secondary max-w-xl">
              {remote ? '由片源实时提供' : catalog.provider === 'preview' ? `今日实时更新 · ${activeBoard.subtitle}` : '根据当前片库排序'}
            </p>
          </motion.div>

          <div className="mt-8 flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
              {boards.map((b) => {
                const active = b.id === activeBoard.id;
                return (
                  <button
                    key={b.id}
                    aria-pressed={active} onClick={() => remote ? setBoard(b.id) : setBoardId(b.id as RankBoardId)}
                    className={`relative rounded-full px-5 py-2 text-sm font-medium transition-colors cursor-pointer ${
                      active
                        ? 'text-[var(--pill-active-ink)]'
                        : 'text-ink-secondary hover:text-ink-strong bg-subtle'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="rankBoardPill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-full pill-active-cinema"
                      />
                    )}
                    <span className="relative z-10">{b.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {remote ? options.data?.types.map(t=>(
                <button key={t.id} aria-pressed={t.id===type} onClick={()=>{setType(t.id);setBoard('');}}
                  className={'rounded-full px-3.5 py-1.5 text-xs font-medium '+(type===t.id?'btn-primary-cinema':'text-ink-secondary hover-bg-subtle')}>
                  {t.name}
                </button>
              )) : FORMAT_TABS.map((fmt) => {
                const active = formatFilter === fmt;
                return (
                  <button
                    key={fmt}
                    onClick={() => setFormatFilter(fmt)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                      active
                        ? 'btn-primary-cinema font-semibold'
                        : 'text-ink-secondary hover:text-ink-strong hover-bg-subtle'
                    }`}
                  >
                    {fmt}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Floating Tonal Ranking Cards */}
      <section className="max-w-[1220px] mx-auto px-5 md:px-10">
        {retry ? <CatalogNotice text="暂时连不上榜单服务" retry={retry} /> :
          remote && page.status === 'missing' ? <CatalogNotice text="当前片源暂不提供此榜单" /> : loading ? (
          <div className="flex flex-col gap-5">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="flex flex-col sm:flex-row gap-6 rounded-[26px] bg-surface p-5 shadow-card"
              >
                <div className="h-52 w-36 shrink-0 rounded-[18px] skeleton-shimmer" />
                <div className="flex-1 flex flex-col justify-between py-2 gap-3">
                  <div className="space-y-3">
                    <div className="h-6 w-2/5 rounded-lg skeleton-shimmer" />
                    <div className="h-4 w-1/3 rounded-lg skeleton-shimmer" />
                    <div className="h-12 w-full rounded-xl skeleton-shimmer" />
                  </div>
                  <div className="flex gap-2">
                    <div className="h-10 w-28 rounded-full skeleton-shimmer" />
                    <div className="h-10 flex-1 rounded-xl skeleton-shimmer" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            {rankedDramas.map((drama, idx) => {
              const rank = remote ? drama.sourceRank ?? page.offset + idx + 1 : idx + 1;
              const expanded = Boolean(expandedIds[drama.id]);
              const visibleEpCount = expanded
                ? Math.min(drama.totalEpisodes, 30)
                : Math.min(drama.totalEpisodes, 12);

              return (
                <motion.article
                  key={drama.id}
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.36,
                    delay: Math.min(idx * 0.045, 0.25),
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="group relative flex flex-col md:flex-row gap-6 rounded-[26px] bg-surface hover-bg-surface p-5 shadow-card hover:shadow-cinema transition-all duration-300"
                >
                  <div
                    className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full blur-[90px] opacity-0 group-hover:opacity-12 transition-opacity duration-500"
                    style={{ backgroundColor: activeBoard.accent }}
                  />

                  <div
                    onClick={() => onOpenDetail(drama.id)}
                    className="relative h-56 w-40 shrink-0 self-center md:self-start overflow-hidden rounded-[20px] shadow-card cursor-pointer"
                  >
                    <CinemaPoster
                      drama={drama}
                      variant="card"
                      className="h-full w-full transition-transform duration-600 group-hover:scale-105"
                    />
                    <div
                      style={getRankStyle(rank)}
                      className="absolute top-2.5 left-2.5 flex h-8 w-8 items-center justify-center rounded-xl text-sm font-bold tabular-nums shadow-card backdrop-blur-md"
                    >
                      {rank}
                    </div>
                  </div>

                  <div className="relative z-10 min-w-0 flex-1 flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-3">
                        <h2
                          onClick={() => onOpenDetail(drama.id)}
                          className="text-lg md:text-xl font-semibold text-ink-strong hover:text-accent-mist transition-colors cursor-pointer"
                        >
                          {drama.title}
                        </h2>
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-accent-mist">
                          <Flame className="h-3.5 w-3.5" />
                          {audienceLabel(drama)}
                        </span>
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px]">
                        {drama.isNew && (
                          <span className="rounded-md bg-[#5A8B7E]/15 px-2 py-0.5 font-medium text-[#4D8476] dark:text-[#A9CEC5]">
                            新剧
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 rounded-md bg-chip px-2 py-0.5 font-medium text-ink">
                          <Star className="h-3 w-3 fill-[#C8A46B] text-[#C8A46B]" />
                          {drama.rating ? `${drama.rating} 分` : '暂无评分'}
                        </span>
                        {drama.collectCount !== '—' && <span className="rounded-md bg-subtle px-2.5 py-0.5 text-ink-secondary">{drama.collectCount} 收藏</span>}
                        <span className="text-ink-muted">
                          {[drama.sourceFormatKnown === false ? null : drama.format, ...drama.genres, `全${drama.totalEpisodes}集`].filter(Boolean).join(' · ')}
                        </span>
                      </div>

                      <p className="mt-3 text-xs md:text-sm leading-relaxed text-ink-secondary line-clamp-2">
                        {drama.synopsis}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        disabled={preferredEpisode(drama) === undefined}
                        onClick={() => onPlayDrama(drama.id, preferredEpisode(drama))}
                        className="btn-primary-cinema inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold active:scale-95 transition-all cursor-pointer mr-1"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        <span>{preferredEpisode(drama) === undefined ? '暂无片源' : '播放正片'}</span>
                      </button>

                      {Array.from({ length: visibleEpCount }, (_, i) => i + 1).map((epNum) => (
                        <button
                          key={epNum}
                          disabled={!canPlayEpisode(drama, epNum)}
                          title={canPlayEpisode(drama, epNum) ? undefined : '此集暂无片源'}
                          onClick={() => onPlayDrama(drama.id, epNum)}
                          className="flex h-9 w-9 items-center justify-center rounded-xl bg-subtle hover-bg-subtle hover:text-ink-strong text-xs font-medium tabular-nums text-ink-secondary transition-all cursor-pointer disabled:opacity-35 disabled:cursor-default"
                        >
                          {epNum}
                        </button>
                      ))}

                      {drama.totalEpisodes > 12 && (
                        <button
                          onClick={() =>
                            setExpandedIds((prev) => ({
                              ...prev,
                              [drama.id]: !prev[drama.id],
                            }))
                          }
                          title={expanded ? '收起选集' : '展开更多集'}
                          className="flex h-9 items-center gap-1 rounded-xl bg-subtle hover-bg-subtle px-2.5 text-xs text-ink-secondary hover:text-ink-strong transition-colors cursor-pointer"
                        >
                          {expanded ? (
                            <ChevronUp className="h-4 w-4" />
                          ) : (
                            <ChevronDown className="h-4 w-4" />
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </div>
        )}
        {remote && (page.previous || page.forward) && (
          <nav className="mt-6 flex justify-center gap-4 text-sm text-ink-secondary">
            {page.previous && <button className="rounded-full bg-subtle px-5 py-2" onClick={page.previous}>上一页</button>}
            {page.forward && <button className="rounded-full bg-subtle px-5 py-2" onClick={page.forward}>下一页</button>}
          </nav>
        )}
      </section>
    </div>
  );
};
