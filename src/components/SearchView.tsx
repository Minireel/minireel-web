import { audienceLabel } from '../hooks/useCatalog';
import { canPlayEpisode, catalogPath, preferredEpisode, useCatalogDramas,
  useCatalogRuntime, useCatalogSuggestions, useCoreCatalogPage } from '../hooks/useCatalog';
import { CatalogNotice } from './CatalogNotice';
import type { Drama } from '../data/dramas';
import React, { useState, useMemo, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  Play,
  Flame,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Search,
} from 'lucide-react';
import { CinemaPoster } from './CinemaPoster';

interface SearchViewProps {
  query: string;
  onSearch: (q: string) => void;
  onBack: () => void;
  onPlayDrama: (dramaId: string, episode?: number) => void;
  onOpenDetail: (dramaId: string) => void;
}

function HighlightText({ text, query }: { text: string; query: string }) {
  if (!query.trim()) return <>{text}</>;
  const safe = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = text.split(new RegExp(`(${safe})`, 'gi'));
  return (
    <>
      {parts.map((part, i) =>
        part.toLowerCase() === query.toLowerCase() ? (
          <span key={i} className="text-accent-mist font-semibold">
            {part}
          </span>
        ) : (
          <React.Fragment key={i}>{part}</React.Fragment>
        )
      )}
    </>
  );
}

export const SearchView: React.FC<SearchViewProps> = ({
  query,
  onSearch,
  onBack,
  onPlayDrama,
  onOpenDetail,
}) => {
  const dramas = useCatalogDramas();
  const suggestions = useCatalogSuggestions();
  const catalog = useCatalogRuntime();
  const remote = catalog.provider === 'core';
  const [pageNumber, setPageNumber] = useState(1);
  const [previousResults, setPreviousResults] = useState<Drama[]>([]);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const page = useCoreCatalogPage(query.trim() ? catalogPath('search', {q:query.trim(),page:pageNumber}) : null);
  const loading = catalog.status === 'loading' || remote && page.status === 'loading';
  const retry = catalog.status === 'error' ? catalog.retry : page.status === 'error' ? page.retry : undefined;

  const results = useMemo(() => {
    if (remote) return Array.from(new Map([...previousResults,...page.dramas].map(d => [d.id,d])).values());
    const q = query.trim().toLowerCase();
    if (!q) return dramas;
    return dramas.filter(
      (d) =>
        d.title.toLowerCase().includes(q) ||
        d.shortTitle.toLowerCase().includes(q) ||
        d.synopsis.toLowerCase().includes(q) ||
        d.format.toLowerCase().includes(q) ||
        d.genres.some((g) => g.toLowerCase().includes(q)) ||
        d.tags.some((t) => t.toLowerCase().includes(q)) ||
        d.cast.some((c) => c.toLowerCase().includes(q))
    );
  }, [remote, previousResults, page.dramas, dramas, query]);

  return (
    <div className="min-h-full w-full px-5 pt-24 pb-28 md:px-10 max-w-[1220px] mx-auto">
      <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="glass-pill inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium text-ink-secondary hover:text-ink-strong transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>返回</span>
          </button>
          <div className="text-sm text-ink-secondary">
            “<span className="text-ink-strong font-medium">{query}</span>” 的搜索结果 · {remote ? '已加载' : '共'}{' '}
            <span className="text-ink-strong">{results.length}</span> 部
          </div>
        </div>
      </div>

      {retry && results.length === 0 ? <CatalogNotice text="暂时连不上搜索服务" retry={retry} /> :
        remote && page.status === 'missing' && results.length === 0 ? <CatalogNotice text="当前片源暂不提供搜索" /> : loading && results.length === 0 ? (
        <div className="flex flex-col gap-5">
          {Array.from({ length: 3 }).map((_, i) => (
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
                <div className="h-10 w-full rounded-xl skeleton-shimmer" />
              </div>
            </div>
          ))}
        </div>
      ) : results.length === 0 ? (
        <div className="rounded-[28px] bg-surface p-12 text-center shadow-card">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-subtle text-accent-mist">
            <Search className="h-6 w-6" />
          </div>
          <h2 className="text-base font-semibold text-ink-strong">
            暂未找到与“{query}”匹配的短剧
          </h2>
          <p className="mt-2 text-xs text-ink-muted">{suggestions.length ? '试试下面这些片库关键词' : '换一个关键词试试'}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {suggestions.map((kw) => (
              <button
                key={kw}
                onClick={() => onSearch(kw)}
                className="rounded-full bg-subtle hover-bg-subtle hover:text-ink-strong px-4 py-1.5 text-xs text-ink transition-colors cursor-pointer"
              >
                {kw}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          {results.map((drama, idx) => {
            const expanded = Boolean(expandedIds[drama.id]);
            const epCount = expanded
              ? Math.min(drama.totalEpisodes, 30)
              : Math.min(drama.totalEpisodes, 12);

            return (
              <motion.article
                key={drama.id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.34, delay: Math.min(idx * 0.04, 0.24) }}
                className="group flex flex-col md:flex-row gap-6 rounded-[26px] bg-surface hover-bg-surface p-5 shadow-card hover:shadow-cinema transition-all"
              >
                <div
                  onClick={() => onOpenDetail(drama.id)}
                  className="relative h-56 w-40 shrink-0 self-center md:self-start overflow-hidden rounded-[20px] shadow-card cursor-pointer"
                >
                  <CinemaPoster
                    drama={drama}
                    variant="card"
                    className="h-full w-full transition-transform duration-600 group-hover:scale-105"
                  />
                </div>

                <div className="min-w-0 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-3">
                      <h2
                        onClick={() => onOpenDetail(drama.id)}
                        className="text-lg md:text-xl font-semibold text-ink-strong hover:text-accent-mist transition-colors cursor-pointer"
                      >
                        <HighlightText text={drama.title} query={query} />
                      </h2>
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-accent-mist">
                        <Flame className="h-3.5 w-3.5" />
                        {audienceLabel(drama)}
                      </span>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px]">
                      {drama.collectCount !== '—' && <span className="rounded-md bg-chip px-2.5 py-0.5 font-medium text-ink">{drama.collectCount} 收藏</span>}
                      <span className="text-ink-muted">
                        {[drama.sourceFormatKnown === false ? null : drama.format, ...new Set([...drama.genres, ...drama.tags.slice(0, 2)])].filter(Boolean).join(' · ')}
                      </span>
                    </div>

                    <p className="mt-3 text-xs md:text-sm leading-relaxed text-ink-secondary line-clamp-3">
                      <HighlightText text={drama.synopsis} query={query} />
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

                    {Array.from({ length: epCount }, (_, i) => i + 1).map((epNum) => (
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
                        className="flex h-9 items-center justify-center rounded-xl bg-subtle hover-bg-subtle px-2.5 text-ink-secondary hover:text-ink-strong transition-colors cursor-pointer"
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
      {results.length > 0 && retry && <CatalogNotice text="未能加载更多搜索结果" retry={retry} />}
      {results.length > 0 && remote && loading && <p role="status" className="mt-5 text-center text-xs text-ink-muted">正在加载更多搜索结果…</p>}
      {remote && page.more && Number.isInteger(page.next) && page.next! > pageNumber && (
        <div className="mt-7 text-center">
          <button type="button" className="glass-pill rounded-full px-5 py-2 text-xs" onClick={() => {
            setPreviousResults(results); setPageNumber(page.next!);
          }}>加载更多</button>
        </div>
      )}
    </div>
  );
};
