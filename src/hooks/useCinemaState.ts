import { preferredQuality, type Quality } from '../data/coreMedia';
import { useState, useEffect, useCallback, useRef } from 'react';
import { DramaComment } from '../data/dramas';
import { api, apiErrorMessage, DEMO_MODE } from '../api/http';

export interface WatchRecord {
  dramaId: string;
  episode: number;
  progress: number; // 0 - 1
  updatedAt: number;
}

export interface CinemaPrefs {
  theme: 'dark' | 'light';
  autoPlayNext: boolean;
  danmakuEnabled: boolean;
  dmDensity: 'sparse' | 'normal' | 'dense' | 'unlimited';
  dmDedup: boolean;
  dmArea: number;
  dmSize: number;
  dmSpeed: number;
  dmOpacity: number;
  ambientGlow: boolean;
  playbackRate: number;
  quality: Quality;
  volume: number;
  muted: boolean;
}

interface CinemaStore {
  history: Record<string, WatchRecord>;
  favorites: string[];
  liked: string[];
  prefs: CinemaPrefs;
  customComments: Record<string, DramaComment[]>;
}

const STORAGE_KEY = 'minireel_private_preview_cinema_v2';
const THEME_KEY = 'minireel_theme_v2';

const DEFAULT_STORE: CinemaStore = {
  history: {
    'ta-yue-zhan-xian': {
      dramaId: 'ta-yue-zhan-xian',
      episode: 1,
      progress: 0.24,
      updatedAt: Date.now() - 1000 * 60 * 6,
    },
    'chang-ye-feng-chun': {
      dramaId: 'chang-ye-feng-chun',
      episode: 14,
      progress: 0.68,
      updatedAt: Date.now() - 1000 * 60 * 52,
    },
    'wu-cheng-hui-sheng': {
      dramaId: 'wu-cheng-hui-sheng',
      episode: 7,
      progress: 0.45,
      updatedAt: Date.now() - 1000 * 60 * 180,
    },
    'gong-lu-qiu-sheng': {
      dramaId: 'gong-lu-qiu-sheng',
      episode: 23,
      progress: 0.82,
      updatedAt: Date.now() - 1000 * 60 * 420,
    },
  },
  favorites: [
    'ta-yue-zhan-xian',
    'chang-ye-feng-chun',
    'wu-cheng-hui-sheng',
    'nan-chu-xiang-wan',
    'xing-he-ni-lv',
  ],
  liked: ['ta-yue-zhan-xian', 'chang-ye-feng-chun', 'ni-hong-shen-chu'],
  prefs: {
    theme: 'dark',
    autoPlayNext: true,
    danmakuEnabled: true,
    dmDensity: 'normal', dmDedup: true, dmArea: .5, dmSize: 1, dmSpeed: 1, dmOpacity: .85,
    ambientGlow: true,
    playbackRate: 1,
    quality: '1080P',
    volume: 0.78,
    muted: false,
  },
  customComments: {},
};

function loadStore(): CinemaStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STORE;
    const parsed = JSON.parse(raw) as Partial<CinemaStore>;
    return {
      history: parsed.history ?? DEFAULT_STORE.history,
      favorites: parsed.favorites ?? DEFAULT_STORE.favorites,
      liked: parsed.liked ?? DEFAULT_STORE.liked,
      prefs: { ...DEFAULT_STORE.prefs, ...(parsed.prefs ?? {}), quality: preferredQuality(parsed.prefs?.quality) },
      customComments: parsed.customComments ?? {},
    };
  } catch {
    return DEFAULT_STORE;
  }
}

function blankCinema(): CinemaStore {
  let theme: CinemaPrefs['theme'] = 'dark';
  try {
    const remembered = localStorage.getItem(THEME_KEY);
    if (remembered === 'light' || remembered === 'dark') theme = remembered;
  } catch {}
  return {...DEFAULT_STORE, history: {}, favorites: [], liked: [], customComments: {},
    prefs: {...DEFAULT_STORE.prefs, theme}};
}
function useStableEvent<T extends (...args: any[]) => any>(fn: T): T {
  const implementation = useRef(fn);
  implementation.current = fn;
  return useCallback((...args: Parameters<T>) => implementation.current(...args), []) as T;
}

type ProgressWrite = Pick<WatchRecord, 'dramaId' | 'episode' | 'progress'>;
const SYNC_MS = 5000;

export function useCinemaState(userId: string | null) {
  const [entry, setEntry] = useState(() => ({
    scope: null as string | null, store: DEMO_MODE ? loadStore() : blankCinema(),
  }));
  const [syncError, setSyncError] = useState<string | null>(null);
  const entryRef = useRef(entry);
  const pending = useRef(new Map<string, ProgressWrite>());
  const ticker = useRef<number | null>(null);
  const generation = useRef(0);
  const writes = useRef<Promise<unknown>>(Promise.resolve());
  const scope = DEMO_MODE ? null : userId;

  const replaceEntry = useCallback((next: typeof entry) => {
    entryRef.current = next;
    setEntry(next);
  }, []);

  useEffect(() => {
    const nextGeneration = ++generation.current;
    const controller = new AbortController();
    pending.current.clear();
    if (ticker.current !== null) window.clearTimeout(ticker.current);
    ticker.current = null;
    setSyncError(null);
    if (!DEMO_MODE) {
      replaceEntry({scope: null, store: blankCinema()});
      if (userId) {
        api<Omit<CinemaStore, 'customComments'>>('/cinema', {signal: controller.signal}).then((remote) => {
          if (generation.current !== nextGeneration) return;
          replaceEntry({
            scope: userId,
            store: {
              history: remote.history, favorites: remote.favorites, liked: remote.liked,
              prefs: {...DEFAULT_STORE.prefs, ...remote.prefs, quality: preferredQuality(remote.prefs?.quality)}, customComments: {},
            },
          });
        }).catch((error) => {
          if (!controller.signal.aborted && generation.current === nextGeneration) setSyncError(apiErrorMessage(error));
        });
      }
    }
    return () => {
      controller.abort();
      generation.current += 1;
      pending.current.clear();
      if (ticker.current !== null) window.clearTimeout(ticker.current);
      ticker.current = null;
    };
  }, [userId, replaceEntry]);

  const store = entry.scope === scope ? entry.store : blankCinema();
  const ready = DEMO_MODE || !!scope && entry.scope === scope;

  useEffect(() => {
    document.documentElement.dataset.theme = store.prefs.theme;
    try {
      localStorage.setItem(THEME_KEY, store.prefs.theme);
      if (DEMO_MODE) localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch {}
  }, [store]);

  function persist(path: string, method: 'PUT' | 'DELETE', body: object, keepalive = false) {
    if (DEMO_MODE || !userId || entryRef.current.scope !== userId) return;
    const version = generation.current;
    writes.current = writes.current.catch(() => undefined).then(async () => {
      if (generation.current !== version) return;
      try {
        await api(path, {method, body, keepalive});
        if (generation.current === version) setSyncError(null);
      } catch (error) {
        if (generation.current === version) {
          setSyncError('观影记录未同步：' + apiErrorMessage(error));
          throw error;
        }
      }
    });
    // Callers can await to flush, but unawaited periodic writes must not leak rejections.
    void writes.current.catch(() => undefined);
  }

  function flushProgress(keepalive = false) {
    if (ticker.current !== null) window.clearTimeout(ticker.current);
    ticker.current = null;
    const records = [...pending.current.values()];
    pending.current.clear();
    if (keepalive) {
      // Page unload cannot wait behind unrelated request completion.
      for (const item of records) void api('/cinema/progress', {method: 'PUT', body: item, keepalive: true}).catch(() => {});
      return;
    }
    for (const item of records) persist('/cinema/progress', 'PUT', item);
  }

  const flushRef = useRef<(keepalive?: boolean) => void>(() => {});
  flushRef.current = flushProgress;
  useEffect(() => {
    if (!userId || DEMO_MODE) return;
    const hide = () => flushRef.current(true);
    const visibility = () => {
      if (document.visibilityState === 'hidden') hide();
    };
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', hide);
    return () => {
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', hide);
    };
  }, [userId]);

  function update(updateStore: (prev: CinemaStore) => CinemaStore) {
    if (entryRef.current.scope !== scope) return;
    const next = updateStore(entryRef.current.store);
    replaceEntry({scope, store: next});
  }

  const recordProgress = (dramaId: string, episode: number, progress: number) => {
    if (!ready || !Number.isFinite(progress)) return;
    const value = Math.max(0, Math.min(1, progress));
    const next: WatchRecord = {dramaId, episode, progress: value, updatedAt: Date.now()};
    update((prev) => ({...prev, history: {...prev.history, [dramaId]: next}}));
    if (DEMO_MODE) return;
    const queued = pending.current.get(dramaId);
    if (queued && queued.episode !== episode) flushProgress();
    pending.current.set(dramaId, {dramaId, episode, progress: value});
    if (value === 1) flushProgress();
    else if (ticker.current === null) ticker.current = window.setTimeout(() => flushRef.current(), SYNC_MS);
  };

  function toggle(id: string, field: 'favorites' | 'liked') {
    if (!ready) return;
    const enabled = !entryRef.current.store[field].includes(id);
    update((prev) => ({...prev, [field]: enabled ? [id, ...prev[field]] : prev[field].filter((x) => x !== id)}));
    persist(field === 'favorites' ? '/cinema/favorite' : '/cinema/like', 'PUT', {dramaId: id, enabled});
  }

  function updatePrefs(patch: Partial<CinemaPrefs>) {
    update((prev) => ({...prev, prefs: {...prev.prefs, ...patch}}));
    persist('/cinema/prefs', 'PUT', {patch});
  }

  function addComment(dramaId: string, content: string, episode: number) {
    if (!DEMO_MODE || !content.trim()) return;
    const newComment: DramaComment = {
      id: crypto.randomUUID(), author: '我 · 设计预览', avatarColor: '#F4C47E',
      content: content.trim(), likes: 0, time: '刚刚', episodeTag: `第${episode}集`,
    };
    update((prev) => ({
      ...prev, customComments: {...prev.customComments,
        [dramaId]: [newComment, ...(prev.customComments[dramaId] ?? [])]},
    }));
  }

  function removeHistoryItem(dramaId?: string) {
    if (!ready) return;
    if (dramaId === undefined) pending.current.clear();
    else pending.current.delete(dramaId);
    update((prev) => {
      if (dramaId === undefined) return {...prev, history:{}};
      const history = {...prev.history};
      delete history[dramaId];
      return {...prev, history};
    });
    persist('/cinema/history', 'DELETE', {dramaId});
  }

  async function clearForLogout() {
    flushProgress();
    await writes.current.catch(() => undefined);
  }

  const onRecordProgress = useStableEvent(recordProgress);
  const onToggleFavorite = useStableEvent((id: string) => toggle(id, 'favorites'));
  const onToggleLike = useStableEvent((id: string) => toggle(id, 'liked'));
  const onUpdatePrefs = useStableEvent(updatePrefs);
  const onAddComment = useStableEvent(addComment);
  const onRemoveHistoryItem = useStableEvent(removeHistoryItem);

  return {
    ...store, ready, syncError, clearForLogout,
    recordProgress: onRecordProgress, toggleFavorite: onToggleFavorite,
    toggleLike: onToggleLike, updatePrefs: onUpdatePrefs,
    addComment: onAddComment, removeHistoryItem: onRemoveHistoryItem,
  };
}
