import { canPlayDrama, catalogPath, preferredEpisode, useCatalogDramas, useCatalogRuntime,
  usePagedCatalog, useRemoteCatalog, type CatalogOptions } from '../hooks/useCatalog';
import { CatalogNotice } from './CatalogNotice';
import React, { useState, useMemo, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Play, Star, Flame, Sparkles } from 'lucide-react';
import {
  Drama,
  DramaFormat,
  DramaGenre,
  FORMAT_TABS,
  GENRE_TABS,
} from '../data/dramas';
import { CinemaPoster } from './CinemaPoster';

interface CategoryViewProps {
  favorites: string[];
  onToggleFavorite: (dramaId: string) => void;
  onPlayDrama: (dramaId: string, episode?: number) => void;
  onOpenDetail: (dramaId: string) => void;
  onToast: (msg: string) => void;
}

type SortMode = 'heat' | 'rating' | 'new';

export const CategoryView: React.FC<CategoryViewProps> = ({
  favorites,
  onToggleFavorite,
  onPlayDrama,
  onOpenDetail,
  onToast,
}) => {
  const dramas = useCatalogDramas();
  const [selectedFormat, setSelectedFormat] = useState<'全部' | DramaFormat>('全部');
  const [selectedGenre, setSelectedGenre] = useState<'全部' | DramaGenre>('全部');
  const [sortMode, setSortMode] = useState<SortMode>('heat');
  const catalog = useCatalogRuntime();
  const remote = catalog.provider === 'core';
  const [coreType, setCoreType] = useState('');
  const [coreBoard, setCoreBoard] = useState('');
  const [selections, setSelections] = useState<Record<string, string>>({});
  const options = useRemoteCatalog<CatalogOptions>(
    catalog.session, remote, catalogPath('category-options', {type:coreType}),
  );
  const activeType = options.data?.types?.find((type) => type.id === coreType) ?? options.data?.types?.[0];
  const activeBoard = options.data?.boards?.find((board) => board.id === coreBoard) ?? options.data?.boards?.[0];
  const page = usePagedCatalog(activeType && activeBoard ? catalogPath('category',
    {type:activeType.id, board:activeBoard.id, selected:JSON.stringify(selections)}) : null);
  const loading = catalog.status === 'loading' ||
    remote && (options.status === 'loading' || page.status === 'loading');
  const failure = catalog.status === 'error' ? catalog.retry :
    options.status === 'error' ? options.retry : page.status === 'error' ? page.retry : undefined;

  const filteredDramas = useMemo(() => {
    if (remote) return page.dramas;
    let list = dramas.filter((d) => {
      if (selectedFormat !== '全部' && d.format !== selectedFormat) return false;
      if (selectedGenre !== '全部' && !d.genres.includes(selectedGenre)) return false;
      return true;
    });

    list = [...list].sort((a, b) => {
      if (sortMode === 'rating') return b.rating - a.rating;
      if (sortMode === 'new') return Number(Boolean(b.isNew)) - Number(Boolean(a.isNew)) || b.heatValue - a.heatValue;
      return b.heatValue - a.heatValue;
    });

    return list;
  }, [remote, page.dramas, dramas, selectedFormat, selectedGenre, sortMode]);

  return (
    <div className="min-h-full w-full px-5 pt-24 pb-24 md:px-10 max-w-[1480px] mx-auto">
      <div
        className="pointer-events-none fixed inset-x-0 top-0 h-72 -z-10"
        style={{ background: 'var(--top-wash)' }}
      />

      {remote ? (
        <section className="rounded-[28px] bg-surface p-5 md:p-7 shadow-cinema mb-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap gap-2">
              {(options.data?.types ?? []).map((type) => (
                <button type="button" key={type.id} onClick={() => {
                  if (type.id === activeType?.id) return;
                  setCoreType(type.id); setCoreBoard(''); setSelections({});
                }} aria-pressed={activeType?.id === type.id} className={`rounded-full px-5 py-2 text-sm font-medium ${activeType?.id === type.id ? 'pill-active-cinema' : 'bg-subtle text-ink-secondary'}`}>{type.name}</button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1 rounded-full bg-subtle p-1">
              {(options.data?.boards ?? []).map((board) => (
                <button type="button" key={board.id} onClick={() => {
                  if (board.id === activeBoard?.id) return;
                  setCoreBoard(board.id); setSelections({});
                }} aria-pressed={activeBoard?.id === board.id} className={`rounded-full px-3.5 py-1.5 text-xs font-medium ${activeBoard?.id === board.id ? 'pill-active-cinema' : 'text-ink-secondary'}`}>{board.name}</button>
              ))}
            </div>
          </div>
          {activeBoard?.groups?.map((group) => (
            <div key={group.id} aria-label={group.name} className="mt-4 flex flex-wrap items-center gap-2">
              <span className="min-w-12 text-xs text-ink-muted">{({综合:'受众',时代背景:'背景',主题情节:'题材',角色设定:'人设'} as Record<string,string>)[group.name] ?? group.name}</span>
              <button type="button" aria-pressed={!selections[group.id]} onClick={() => setSelections(previous=>{
                const next={...previous}; delete next[group.id]; return next;
              })} className={'rounded-full px-4 py-1.5 text-xs font-medium '+(!selections[group.id]?'btn-primary-cinema':'bg-subtle text-ink-secondary')}>全部</button>
              {group.options.map((option) => (
                <button type="button" key={option.id} aria-pressed={selections[group.id] === option.id} onClick={() => setSelections((previous) => {
                  const next = {...previous};
                  if (next[group.id] === option.id) delete next[group.id];
                  else next[group.id] = option.id;
                  return next;
                })} className={`rounded-full px-4 py-1.5 text-xs font-medium ${selections[group.id] === option.id ? 'btn-primary-cinema' : 'bg-subtle text-ink-secondary'}`}>{option.name}</button>
              ))}
            </div>
          ))}
        </section>
      ) : (
      <section className="rounded-[28px] bg-surface p-5 md:p-7 shadow-cinema mb-8 transition-colors duration-300">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div className="flex flex-wrap items-center gap-2">
            {FORMAT_TABS.map((fmt) => {
              const active = selectedFormat === fmt;
              return (
                <button
                  key={fmt}
                  onClick={() => setSelectedFormat(fmt)}
                  className={`relative rounded-full px-5 py-2 text-sm font-medium transition-colors cursor-pointer ${
                    active ? 'text-[var(--pill-active-ink)]' : 'text-ink-secondary hover:text-ink-strong'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="categoryFormatPill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-full pill-active-cinema"
                    />
                  )}
                  <span className="relative z-10">{fmt}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1 rounded-full bg-subtle p-1">
            {(
              [
                { id: 'heat', label: '综合热度' },
                { id: 'rating', label: '高分口碑' },
                { id: 'new', label: '最新上线' },
              ] as const
            ).map((item) => {
              const active = sortMode === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setSortMode(item.id)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                    active
                      ? 'pill-active-cinema'
                      : 'text-ink-secondary hover:text-ink-strong'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {GENRE_TABS.map((genre) => {
            const active = selectedGenre === genre;
            return (
              <button
                key={genre}
                onClick={() => setSelectedGenre(genre)}
                className={`rounded-full px-4 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                  active
                    ? 'btn-primary-cinema font-semibold'
                    : 'bg-subtle hover-bg-subtle text-ink-secondary hover:text-ink-strong'
                }`}
              >
                {genre}
              </button>
            );
          })}
        </div>
      </section>

      )}
      <div className="mb-5 flex items-center justify-between px-1">
        <div className="flex items-center gap-2 text-xs text-ink-secondary">
          <Sparkles className="h-3.5 w-3.5 text-accent-mist" />
          <span>
            {remote ? '已加载' : '精选片库 · 共'} <strong className="text-ink-strong">{filteredDramas.length}</strong> 部短剧
          </span>
        </div>
        {(remote ? Object.keys(selections).length > 0 : selectedFormat !== '全部' || selectedGenre !== '全部') && (
          <button
            onClick={() => {
              if (remote) setSelections({});
              else { setSelectedFormat('全部'); setSelectedGenre('全部'); }
            }}
            className="text-xs text-accent-mist hover:text-ink-strong transition-colors cursor-pointer"
          >
            重置筛选
          </button>
        )}
      </div>

      {failure ? <CatalogNotice text="暂时连不上分类服务" retry={failure} /> :
        remote && (options.status === 'missing' || page.status === 'missing') ? <CatalogNotice text="当前片源暂不提供此分类" /> : loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-5">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="flex flex-col gap-3">
              <div className="aspect-[2/3] w-full rounded-[22px] skeleton-shimmer" />
              <div className="h-4 w-3/4 rounded-lg skeleton-shimmer" />
              <div className="h-3 w-1/2 rounded-lg skeleton-shimmer" />
            </div>
          ))}
        </div>
      ) : filteredDramas.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-[28px] bg-surface py-24 text-center shadow-card">
          <p className="text-base text-ink-strong">该组合下暂无短剧</p>
          <p className="mt-2 text-xs text-ink-secondary">试试切换其他题材或浏览全部精选</p>
          <button
            onClick={() => {
              if (remote) setSelections({});
              else { setSelectedFormat('全部'); setSelectedGenre('全部'); }
            }}
            className="mt-6 btn-primary-cinema rounded-full px-6 py-2.5 text-xs font-semibold cursor-pointer"
          >
            查看全部短剧
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-5">
          {filteredDramas.map((drama, idx) => (
            <DramaPosterCard
              key={drama.id}
              drama={drama}
              index={idx}
              isFavorite={favorites.includes(drama.id)}
              onToggleFavorite={() => {
                onToggleFavorite(drama.id);
                onToast(
                  favorites.includes(drama.id)
                    ? `已取消追剧《${drama.shortTitle}》`
                    : `已加入追剧《${drama.shortTitle}》`
                );
              }}
              onPlay={() => onPlayDrama(drama.id, preferredEpisode(drama))}
              onOpenDetail={() => onOpenDetail(drama.id)}
            />
          ))}
        </div>
      )}
      {remote && (page.previous || page.forward) && (
          <nav className="mt-6 flex justify-center gap-4 text-sm text-ink-secondary">
            {page.previous && <button className="rounded-full bg-subtle px-5 py-2" onClick={page.previous}>上一页</button>}
            {page.forward && <button className="rounded-full bg-subtle px-5 py-2" onClick={page.forward}>下一页</button>}
          </nav>
        )}
    </div>
  );
};

interface DramaPosterCardProps {
  drama: Drama;
  index: number;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  onPlay: () => void;
  onOpenDetail: () => void;
}

export const DramaPosterCard: React.FC<DramaPosterCardProps> = ({
  drama,
  index,
  isFavorite,
  onToggleFavorite,
  onPlay,
  onOpenDetail,
}) => {
  return (
    <motion.article
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.36, delay: Math.min(index * 0.03, 0.28), ease: [0.22, 1, 0.36, 1] }}
      className="group flex flex-col cursor-pointer"
      onClick={onOpenDetail}
    >
      <div className="relative aspect-[2/3] w-full overflow-hidden rounded-[22px] bg-[#161820] shadow-card transition-all duration-400 group-hover:-translate-y-1.5 group-hover:shadow-cinema">
        <CinemaPoster
          drama={drama}
          variant="card"
          className="h-full w-full transition-transform duration-700 ease-out group-hover:scale-105"
        />

        <div className="absolute top-3 left-3 flex items-center gap-1.5">
          {drama.isNew && (
            <span className="rounded-full bg-[#F4F3EF]/92 px-2.5 py-0.5 text-[10px] font-semibold text-[#151820]">
              新剧
            </span>
          )}
          {drama.rating > 0 && <span className="rounded-full bg-[#0E1016]/55 px-2 py-0.5 text-[10px] font-medium text-[#ECEEF2] backdrop-blur-md">
            {drama.rating} 分
          </span>}
        </div>

        <button
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite();
          }}
          aria-label={isFavorite ? "取消收藏" : "收藏本剧"}
          aria-pressed={isFavorite}
          className={`absolute top-3 right-3 z-10 flex h-8 w-8 items-center justify-center rounded-full backdrop-blur-md transition-all cursor-pointer ${
            isFavorite
              ? 'bg-[#12141B]/65 text-white opacity-100'
              : 'bg-[#0E1016]/45 text-white/75 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:bg-[#0E1016]/75 hover:text-white'
          }`}
        >
          <Star className={`h-3.5 w-3.5 ${isFavorite ? 'fill-[#E2C9A6] text-[#E2C9A6]' : ''}`} />
        </button>

        <div className="absolute bottom-3 right-3 rounded-full bg-[#0E1016]/55 px-2.5 py-0.5 text-[10px] text-[#DCE1EA] backdrop-blur-md group-hover:opacity-0 transition-opacity">
          全{drama.totalEpisodes}集
        </div>

        <div className="pointer-events-none absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-[#0D0E12]/90 via-[#0D0E12]/32 to-transparent p-3.5 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-300">
          <p className="text-[11px] leading-relaxed text-[#DCE1EA]/88 line-clamp-2 mb-3">
            {drama.tagline}
          </p>
          {canPlayDrama(drama) ? <button
            onClick={(e) => {
              e.stopPropagation();
              onPlay();
            }}
            className="pointer-events-auto flex w-full items-center justify-center gap-1.5 rounded-full bg-[#F5F4F0] hover:bg-white py-2 text-xs font-semibold text-[#151820] active:scale-[0.97] transition-all cursor-pointer shadow-card"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            <span>立即播放</span>
          </button> : <span className="text-center text-[11px] text-white/80">暂无片源</span>}
        </div>
      </div>

      <div className="mt-3 px-0.5">
        <h3 className="text-sm font-medium text-ink-strong group-hover:text-accent-mist transition-colors truncate">
          {drama.title}
        </h3>
        <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-ink-muted">
          <div className="flex items-center gap-1.5 truncate">
            {drama.genres.slice(0, 2).map((g) => (
              <span key={g} className="rounded-md bg-subtle px-1.5 py-0.5 text-ink-secondary">
                {g}
              </span>
            ))}
          </div>
          <span className="flex items-center gap-0.5 shrink-0 text-ink-secondary">
            <Flame className="h-3 w-3 text-accent-mist" />
            {drama.playCount !== undefined ? drama.heat+'播放' : drama.heat}
          </span>
        </div>
      </div>
    </motion.article>
  );
};
