import { QUALITIES } from '../data/coreMedia';
import { canPlayEpisode, catalogPath, isDesignPreview, preferredEpisode, useCatalogDramas, useCoreCatalogPage } from '../hooks/useCatalog';
import React, { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  Play,
  Clock,
  Star,
  Heart,
  SlidersHorizontal,
  Trash2,
  Sparkles,
  Film,
  Sun,
  Moon,
  LogOut,
} from 'lucide-react';
import type { Drama } from '../data/dramas';
import { CinemaPrefs, WatchRecord } from '../hooks/useCinemaState';
import { PlatformUser } from '../hooks/usePlatformStore';
import { CinemaPoster } from './CinemaPoster';
import { DramaPosterCard } from './CategoryView';

interface MineViewProps {
  currentUser: PlatformUser | null;
  onLogout: () => void;
  history: Record<string, WatchRecord>;
  favorites: string[];
  prefs: CinemaPrefs;
  onUpdatePrefs: (patch: Partial<CinemaPrefs>) => void;
  onToggleFavorite: (dramaId: string) => void;
  onRemoveHistory: (dramaId?: string) => void;
  onPlayDrama: (dramaId: string, episode?: number) => void;
  onOpenDetail: (dramaId: string) => void;
  onGoRecommend: () => void;
  onToast: (msg: string) => void;
}

type MineTab = 'history' | 'favorites' | 'prefs';

function formatRelativeTime(ts: number): string {
  const diffMin = Math.max(1, Math.floor((Date.now() - ts) / 60000));
  if (diffMin < 60) return `${diffMin} 分钟前`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} 小时前`;
  return `${Math.floor(diffHr / 24)} 天前`;
}

export const MineView: React.FC<MineViewProps> = ({
  currentUser,
  onLogout,
  history,
  favorites,
  prefs,
  onUpdatePrefs,
  onToggleFavorite,
  onRemoveHistory,
  onPlayDrama,
  onOpenDetail,
  onGoRecommend,
  onToast,
}) => {
  const dramas = useCatalogDramas();
  const [activeTab, setActiveTab] = useState<MineTab>('history');

  // A fresh tab has only the current home feed. Resolve missing cards in small batches.
  // Keep the original batch stable as remember() adds resolved cards to the catalog.
  const [shelfIds] = useState(() => {
    const feed = new Set(dramas.map(d => d.id));
    return [...new Set([...Object.keys(history), ...favorites])].filter(id => !feed.has(id));
  });
  const [batch, setBatch] = useState(0);
  const requested = shelfIds.slice(batch*20, batch*20+20);
  const shelf = useCoreCatalogPage(requested.length ? catalogPath('library',{ids:requested.join(',')}) : null);
  const historyCount = Object.keys(history).length;
  const historyList = useMemo(() => {
    return Object.values(history)
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .map((rec) => ({
        record: rec,
        drama: dramas.find((d) => d.id === rec.dramaId),
      }))
      .filter((x): x is { record: WatchRecord; drama: Drama } => Boolean(x.drama));
  }, [dramas, history]);

  const favoriteDramas = useMemo(
    () =>
      favorites
        .map((id) => dramas.find((d) => d.id === id))
        .filter((d): d is Drama => Boolean(d)),
    [dramas, favorites]
  );

  const totalEpisodesWatched = useMemo(
    () => historyList.reduce((acc, item) => acc + item.record.episode, 0),
    [historyList]
  );

  return (
    <div className="min-h-full w-full px-5 pt-24 pb-28 md:px-10 max-w-[1320px] mx-auto">
      {/* Personal Private Cinema Banner */}
      <section className="relative overflow-hidden rounded-[30px] bg-surface p-7 md:p-10 shadow-cinema mb-8 transition-colors duration-300">
        <div
          className="pointer-events-none absolute -top-24 -right-20 h-80 w-80 rounded-full blur-[120px] opacity-20"
          style={{ background: 'radial-gradient(circle, #8FA8C8 0%, #636B8A 65%, transparent 100%)' }}
        />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <div className="flex h-16 w-16 md:h-20 md:w-20 shrink-0 items-center justify-center rounded-[24px] bg-elevated text-ink-strong font-display text-2xl md:text-3xl font-semibold shadow-card">
              {currentUser ? currentUser.nickname.slice(0, 1) : 'M'}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-chip px-3 py-0.5 text-[11px] font-medium text-ink-secondary">
                  <Sparkles className="h-3 w-3 text-accent-mist" />
                  <span>
                    {currentUser
                      ? currentUser.role === 'vip'
                        ? '尊享放映官'
                        : currentUser.role === 'admin'
                          ? '站点主理人'
                          : '观影成员'
                      : '私有界面预览'}
                  </span>
                </span>
                {currentUser && (
                  <span className="text-[11px] text-ink-muted">
                    @{currentUser.username} · 加入于 {currentUser.joinedAt}
                  </span>
                )}
              </div>
              <h1 className="font-display text-2xl md:text-3xl font-semibold text-ink-strong">
                {currentUser ? `${currentUser.nickname}的私人放映厅` : '私人放映厅'}
              </h1>
              <p className="mt-1 text-xs md:text-sm text-ink-secondary">
                {currentUser
                  ? '无广告、零打扰，按你最舒服的节奏慢慢追完每一部好剧'
                  : '这里展示观影进度、收藏片单与个人偏好的示例'}
              </p>

              {/* Auth Quick Actions */}
              <div className="mt-4 flex flex-wrap items-center gap-2.5">
                {currentUser ? (
                  <button onClick={onLogout} className="inline-flex items-center gap-1.5 rounded-full bg-subtle hover-bg-subtle px-3.5 py-1.5 text-xs font-medium text-ink-secondary hover:text-[#D96B77] transition-colors cursor-pointer">
                    <LogOut className="h-3.5 w-3.5" />退出登录
                  </button>
                ) : (
                  <>
                    <button onClick={onGoRecommend} className="btn-primary-cinema inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold cursor-pointer"><Play className="h-3.5 w-3.5" />回到推荐</button>
                    <button onClick={() => setActiveTab('prefs')} className="inline-flex items-center gap-1.5 rounded-full bg-subtle hover-bg-subtle px-4 py-1.5 text-xs text-ink cursor-pointer"><SlidersHorizontal className="h-3.5 w-3.5" />观影偏好</button>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:gap-4">
            {[
              { label: '在看剧集', value: historyCount },
              { label: '追剧清单', value: favorites.length },
              { label: '累计已刷', value: `${totalEpisodesWatched} 集` },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-2xl bg-subtle px-1 sm:px-4 py-3 text-center min-w-0 sm:min-w-[92px]"
              >
                <div className="text-lg md:text-xl font-semibold text-ink-strong tabular-nums">
                  {stat.value}
                </div>
                <div className="mt-0.5 text-[11px] text-ink-muted">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Smooth Sliding Tabs */}
      <div className="mb-7 flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'history', label: '继续观看', icon: Clock, count: historyCount },
            { id: 'favorites', label: '我的收藏', icon: Star, count: favorites.length },
            { id: 'prefs', label: '观影偏好', icon: SlidersHorizontal },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`relative inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                active
                  ? 'text-[var(--pill-active-ink)]'
                  : 'text-ink-secondary hover:text-ink-strong bg-surface shadow-card'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="mineActiveTab"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-full pill-active-cinema"
                />
              )}
              <Icon className="relative z-10 h-4 w-4" />
              <span className="relative z-10">{tab.label}</span>
              {'count' in tab && (
                <span
                  className={`relative z-10 text-xs tabular-nums ${
                    active ? 'text-ink-secondary' : 'text-ink-muted'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {activeTab !== 'prefs' && shelfIds.length > 0 && (
        <div className="mb-4 flex gap-4 text-xs text-ink-secondary" role="status">
          {shelf.status === 'loading' && '正在找回片单…'}
          {shelf.status === 'error' && <button onClick={shelf.retry}>片单加载失败，点击重试</button>}
          {shelf.status === 'ready' && (batch+1)*20 < shelfIds.length &&
            <button onClick={() => setBatch(n => n+1)}>加载更多片单资料</button>}
        </div>
      )}
      {/* Tab Panel: Continue Watching */}
      {activeTab === 'history' && (
        <div>
          {historyCount > 0 && (
            <div className="mb-4 flex justify-end">
              <button type="button" className="inline-flex items-center gap-1.5 rounded-full bg-subtle px-4 py-2 text-xs text-ink-secondary hover:text-[#D96B77]"
                onClick={() => {
                  if (window.confirm('清空此账号的全部观看记录？收藏会保留，此操作无法撤销。')) {
                    onRemoveHistory();
                    onToast('已清空观看记录');
                  }
                }}>
                <Trash2 className="h-3.5 w-3.5" />清空观看记录
              </button>
            </div>
          )}
          {historyList.length === 0 ? (
            <EmptyState
              title={historyCount ? "正在查找历史剧集" : "还没有观影记录"}
              subtitle={historyCount ? "暂未匹配到片库的记录仍会保留" : "去推荐页直接开始看一部，进度会自动为你记住"}
              cta="去推荐页逛逛"
              onAction={onGoRecommend}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {historyList.map(({ drama, record }, idx) => (
                <motion.article
                  key={drama.id}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.32, delay: idx * 0.04 }}
                  className="group relative flex gap-4 rounded-[24px] bg-surface hover-bg-surface p-4 shadow-card hover:shadow-cinema transition-all"
                >
                  <div
                    onClick={() => onOpenDetail(drama.id)}
                    className="relative h-36 w-24 shrink-0 overflow-hidden rounded-[16px] shadow-card cursor-pointer"
                  >
                    <CinemaPoster
                      drama={drama}
                      variant="thumb"
                      className="h-full w-full transition-transform duration-500 group-hover:scale-105"
                    />
                  </div>

                  <div className="min-w-0 flex-1 flex flex-col justify-between py-0.5">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3
                          onClick={() => onOpenDetail(drama.id)}
                          className="text-sm md:text-base font-semibold text-ink-strong hover:text-accent-mist transition-colors truncate cursor-pointer"
                        >
                          {drama.title}
                        </h3>
                        <button
                          onClick={() => {
                            onRemoveHistory(drama.id);
                            onToast('已移除该条观看记录');
                          }}
                          title="移除记录"
                          className="opacity-0 group-hover:opacity-100 text-ink-muted hover:text-[#D96B77] transition-all cursor-pointer p-1"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="mt-1.5 flex items-center gap-2 text-xs text-ink-secondary">
                        <span className="text-ink font-medium">
                          看到第 {record.episode} 集
                        </span>
                        <span>·</span>
                        <span>全 {drama.totalEpisodes} 集</span>
                        <span>·</span>
                        <span className="text-ink-muted">{formatRelativeTime(record.updatedAt)}</span>
                      </div>

                      <div className="mt-3.5">
                        <div
                          className="h-1.5 w-full rounded-full overflow-hidden"
                          style={{ background: 'var(--bg-track)' }}
                        >
                          <div
                            className="h-full rounded-full bg-[var(--accent-mist)]"
                            style={{ width: `${Math.max(8, Math.round(record.progress * 100))}%` }}
                          />
                        </div>
                        <div className="mt-1 text-[10px] text-ink-muted tabular-nums">
                          本集进度 {Math.round(record.progress * 100)}%
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center gap-2.5">
                      <button
                        disabled={!canPlayEpisode(drama, record.episode)}
                        onClick={() => onPlayDrama(drama.id, record.episode)}
                        className="btn-primary-cinema inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold cursor-pointer"
                      >
                        <Play className="h-3 w-3 fill-current" />
                        <span>{canPlayEpisode(drama, record.episode) ? '继续播放' : '片源不可用'}</span>
                      </button>
                      <button
                        onClick={() => onOpenDetail(drama.id)}
                        className="rounded-full bg-subtle hover-bg-subtle px-3.5 py-1.5 text-xs text-ink-secondary hover:text-ink-strong transition-colors cursor-pointer"
                      >
                        详情选集
                      </button>
                    </div>
                  </div>
                </motion.article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab Panel: Favorites */}
      {activeTab === 'favorites' && (
        <div>
          {favoriteDramas.length === 0 ? (
            <EmptyState
              title={favorites.length ? "正在查找收藏剧集" : "追剧清单空空如也"}
              subtitle={favorites.length ? "暂未匹配到片库的收藏仍会保留" : "在推荐页或详情页点击星标，把心仪的短剧收进这里"}
              cta="发现精选好剧"
              onAction={onGoRecommend}
            />
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-5">
              {favoriteDramas.map((drama, idx) => (
                <DramaPosterCard
                  key={drama.id}
                  drama={drama}
                  index={idx}
                  isFavorite={true}
                  onToggleFavorite={() => onToggleFavorite(drama.id)}
                  onPlay={() => onPlayDrama(drama.id, preferredEpisode(drama,history[drama.id]?.episode))}
                  onOpenDetail={() => onOpenDetail(drama.id)}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab Panel: Preferences */}
      {activeTab === 'prefs' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-4xl">
          {/* Theme Mode Card */}
          <div className="rounded-[24px] bg-surface p-5 shadow-card flex flex-col justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-ink-strong">界面外观主题</h3>
              <p className="mt-1 text-xs text-ink-muted">
                柔光浅色采用暖纸灰底色，白日刷剧柔和不晃眼
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  onUpdatePrefs({ theme: 'dark' });
                  onToast('已切换至静谧暗色模式');
                }}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                  prefs.theme === 'dark'
                    ? 'btn-primary-cinema font-semibold'
                    : 'bg-subtle hover-bg-subtle text-ink-secondary hover:text-ink-strong'
                }`}
              >
                <Moon className="h-3.5 w-3.5" />
                <span>静谧暗色</span>
              </button>
              <button
                onClick={() => {
                  onUpdatePrefs({ theme: 'light' });
                  onToast('已切换至柔光浅色模式');
                }}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                  prefs.theme === 'light'
                    ? 'btn-primary-cinema font-semibold'
                    : 'bg-subtle hover-bg-subtle text-ink-secondary hover:text-ink-strong'
                }`}
              >
                <Sun className="h-3.5 w-3.5" />
                <span>柔光浅色</span>
              </button>
            </div>
          </div>

          <PrefToggleCard
            title="自动连播下一集"
            desc="单集播放结束后 3 秒自动无缝衔接下一集，解放双手"
            checked={prefs.autoPlayNext}
            onChange={(v) => {
              onUpdatePrefs({ autoPlayNext: v });
              onToast(v ? '已开启自动连播' : '已关闭自动连播');
            }}
          />
          <PrefToggleCard
            title="氛围背光模式"
            desc="使用剧集配色，为播放区域添加柔和的氛围光"
            checked={prefs.ambientGlow}
            onChange={(v) => {
              onUpdatePrefs({ ambientGlow: v });
              onToast(v ? '氛围背光已开启' : '氛围背光已关闭');
            }}
          />
          {isDesignPreview && <>
          <PrefToggleCard
            title="默认开启弹幕"
            desc="进入放映画面时自动展示精选氛围弹幕（按 D 键可随时开关）"
            checked={prefs.danmakuEnabled}
            onChange={(v) => onUpdatePrefs({ danmakuEnabled: v })}
          />

          <div className="rounded-[24px] bg-surface p-5 shadow-card flex flex-col justify-between gap-4 md:col-span-2">
            <div>
              <h3 className="text-sm font-semibold text-ink-strong">默认优先画质</h3>
              <p className="mt-1 text-xs text-ink-muted">进入播放页时自动优先选择的清晰度档位</p>
            </div>
            <div className="flex items-center gap-2">
              {QUALITIES.map((q) => (
                <button
                  key={q}
                  onClick={() => {
                    onUpdatePrefs({ quality: q });
                    onToast(`默认画质已设为 ${q}`);
                  }}
                  className={`rounded-full px-4 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                    prefs.quality === q
                      ? 'btn-primary-cinema font-semibold'
                      : 'bg-subtle hover-bg-subtle text-ink-secondary hover:text-ink-strong'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
          </>}
        </div>
      )}
    </div>
  );
};

const PrefToggleCard: React.FC<{
  title: string;
  desc: string;
  checked: boolean;
  onChange: (val: boolean) => void;
}> = ({ title, desc, checked, onChange }) => (
  <div
    onClick={() => onChange(!checked)}
    className="rounded-[24px] bg-surface hover-bg-surface p-5 shadow-card flex items-center justify-between gap-4 transition-colors cursor-pointer"
  >
    <div>
      <h3 className="text-sm font-semibold text-ink-strong">{title}</h3>
      <p className="mt-1 text-xs leading-relaxed text-ink-muted">{desc}</p>
    </div>
    <button
      type="button"
      aria-checked={checked}
      role="switch"
      style={{
        background: checked ? 'var(--accent-switch)' : 'var(--bg-track)',
      }}
      className="relative h-7 w-12 shrink-0 rounded-full transition-colors cursor-pointer"
    >
      <span
        style={{ background: 'var(--accent-knob)' }}
        className={`absolute top-1 h-5 w-5 rounded-full shadow-sm transition-transform ${
          checked ? 'left-6' : 'left-1'
        }`}
      />
    </button>
  </div>
);

const EmptyState: React.FC<{
  title: string;
  subtitle: string;
  cta: string;
  onAction: () => void;
}> = ({ title, subtitle, cta, onAction }) => (
  <div className="flex flex-col items-center justify-center rounded-[28px] bg-surface py-20 px-6 text-center shadow-card">
    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-subtle text-accent-mist mb-4">
      <Film className="h-6 w-6" />
    </div>
    <h3 className="text-base font-semibold text-ink-strong">{title}</h3>
    <p className="mt-1.5 text-xs text-ink-muted max-w-sm">{subtitle}</p>
    <button
      onClick={onAction}
      className="mt-6 btn-primary-cinema rounded-full px-6 py-2.5 text-xs font-semibold cursor-pointer"
    >
      {cta}
    </button>
  </div>
);
