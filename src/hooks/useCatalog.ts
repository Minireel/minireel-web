/// <reference types="vite/client" />
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { DRAMAS, HOT_SEARCHES, type Drama } from '../data/dramas';
import { api, ApiError } from '../api/http';

export const isDesignPreview = import.meta.env.VITE_MINIREEL_DEMO === '1';
export type CatalogProvider = 'core' | 'preview';
type LoadStatus = 'ready' | 'error' | 'loading' | 'idle' | 'missing';
const EMPTY: Drama[] = [];
const EMPTY_BOOK: Readonly<Record<string, Drama>> = {};
const rememberNothing = (_dramas: Drama[]) => {};
export const CatalogContext = createContext<Drama[]>(EMPTY);
export const CatalogRuntimeContext = createContext({
  session: null as string | null,
  provider: null as CatalogProvider | null,
  status: 'loading' as LoadStatus,
  retry: () => {},
  remember: rememberNothing,
});
export function useCatalogDramas() { return useContext(CatalogContext); }
export function useCatalogRuntime() { return useContext(CatalogRuntimeContext); }
export function useCatalogSuggestions(query = '', enabled = true) {
  const runtime = useCatalogRuntime();
  const [term,setTerm] = useState('');
  useEffect(() => {
    const timer = window.setTimeout(() => setTerm(query.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [query]);
  const result = useRemoteCatalog<{words:string[]}>(runtime.session, enabled && runtime.provider === 'core',
    catalogPath('suggestions',{q:term}));
  const dramas = useCatalogDramas();
  return useMemo(() => isDesignPreview ? HOT_SEARCHES : runtime.provider === 'core' ? (term === query.trim() ? result.data?.words ?? [] : []) : [...dramas]
    .filter((d) => d.shortTitle).sort((a,b) => b.heatValue-a.heatValue).map(d => d.shortTitle).slice(0,10), [dramas, runtime.provider, query, term, result.data]);
}

export type CatalogReply = { ok: true; provider: 'core'; dramas: Drama[]; more?: boolean; next?: number };
type LoadState = { session: string; dramas: Drama[]; provider: CatalogProvider | null; next?:number; status: 'ready' | 'error' };

export function catalogPath(resource: 'seasons' | 'creators' | 'reviews' | 'related' | 'suggestions' | 'library' | 'recommendations' | 'ranks' | 'category-options' | 'category' | 'search' | 'detail',
  params: Record<string, string | number | undefined> = {}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value !== undefined && value !== '') query.set(key, String(value));
  return '/catalog/' + resource + (query.size ? '?' + query.toString() : '');
}

export function usableCoverUrl(value?: string) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password && !url.hash ? url.href : null;
  } catch { return null; }
}

export function audienceLabel(drama: Drama) {
  if (drama.playCount !== undefined) return drama.heat + '次播放';
  if (drama.sourceFormatKnown !== undefined) return '';
  return drama.heat === '—' ? '暂无热度' : drama.heat + ' 热度';
}

export function canPlayEpisode(drama: Drama, episode: number) {
  return Number.isInteger(episode) && episode>=1 && episode<=drama.totalEpisodes;
}

export function canPlayDrama(drama: Drama) {
  return drama.totalEpisodes>0;
}

export function preferredEpisode(drama: Drama, requested = 1) {
  return canPlayEpisode(drama,requested) ? requested : canPlayDrama(drama) ? 1 : undefined;
}

function validDrama(value: unknown): value is Drama {
  if (!value || typeof value !== 'object') return false;
  const d = value as Drama;
  return typeof d.id === 'string' && /^[\w-]{1,100}$/.test(d.id)
    && typeof d.title === 'string' && Number.isInteger(d.totalEpisodes)
    && Array.isArray(d.genres) && Array.isArray(d.tags) && Array.isArray(d.cast)
    && typeof d.palette === 'object' && d.palette !== null;
}

export function useLoadCatalog(session: string | null) {
  const [snapshot, setSnapshot] = useState<LoadState>();
  const [book, setBook] = useState<{ session: string; entries: Readonly<Record<string, Drama>> }>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (isDesignPreview || !session) { setBook(undefined); return; }
    const wire = new AbortController();
    void api<CatalogReply>('/catalog', {signal: wire.signal}).then((x) => {
      if (!Array.isArray(x.dramas)) throw Error('catalog');
      if (!wire.signal.aborted) setSnapshot({session,dramas:x.dramas.filter(validDrama),next:x.more?x.next:undefined,
        provider:'core',status:'ready'});
    }).catch(() => {
      if (!wire.signal.aborted) setSnapshot({session,dramas:EMPTY,provider:null,status:'error'});
    });
    return () => wire.abort();
  }, [session, attempt]);
  const retry = useCallback(() => { setSnapshot(undefined); setAttempt((value) => value + 1); }, []);
  const remember = useCallback((dramas: Drama[]) => {
    if (!session || !dramas.length || isDesignPreview) return;
    setBook((previous) => {
      const dict = new Map<string, Drama>(previous?.session === session ? Object.entries(previous.entries) : []);
      for (const drama of dramas) {
        if (!validDrama(drama)) continue;
        dict.delete(drama.id);
        dict.set(drama.id, drama);
      }
      // A long browsing session must not retain an unbounded metadata cache.
      return {session, entries: Object.fromEntries(Array.from(dict).slice(-1200))};
    });
  }, [session]);
  if (isDesignPreview) return {session:null,next:undefined,dramas:DRAMAS,book:EMPTY_BOOK,provider:'preview' as const,status:'ready' as const,retry,remember};
  const current = session && snapshot?.session === session ? snapshot : undefined;
  return {
    session, next:current?.next, dramas:current?.dramas ?? EMPTY, provider:current?.provider ?? null,
    status:current?.status ?? ('loading' as const),
    book:book && book.session === session ? book.entries : EMPTY_BOOK, retry, remember,
  };
}

export interface CatalogOptions {
  types: {id: string; name: string}[];
  boards: {id: string; name: string; groups: {id: string; name: string; options:{id: string; name: string}[]}[]}[];
}

export function useRemoteCatalog<T>(session: string | null, enabled: boolean, path: string | null) {
  const key = session && enabled && path ? session + ' ' + path : null;
  const [attempt, setAttempt] = useState(0);
  const [snapshot, setSnapshot] = useState<{key: string; data?: T; status: LoadStatus}>();
  useEffect(() => {
    if (!key || !path) return;
    const controller = new AbortController();
    void api<T>(path, {signal:controller.signal}).then((data) => {
      if (!controller.signal.aborted) setSnapshot({key, data, status:'ready'});
    }).catch((error) => {
      if (!controller.signal.aborted) {
        setSnapshot({key, status:error instanceof ApiError && error.status === 404 ? 'missing' : 'error'});
      }
    });
    return () => controller.abort();
  }, [key, path, attempt]);
  const retry = useCallback(() => {setSnapshot(undefined); setAttempt((value) => value + 1); }, []);
  const entry = snapshot?.key === key ? snapshot : undefined;
  return {data:entry?.data, status:key ? entry?.status ?? 'loading' as const : 'idle' as const,retry};
}

export function useCoreCatalogPage(path: string | null, source?: React.ContextType<typeof CatalogRuntimeContext>) {
  const context = useCatalogRuntime();
  const runtime = source ?? context;
  const { remember } = runtime;
  const request = useRemoteCatalog<CatalogReply>(runtime.session, runtime.provider === 'core', path);
  const dramas = useMemo(() => Array.isArray(request.data?.dramas) ? request.data.dramas.filter(validDrama) : EMPTY, [request.data]);
  useEffect(() => remember(dramas), [dramas, remember]);
  return {...request, dramas, more: request.data?.more === true, next: request.data?.next};
}

export function usePagedCatalog(path: string | null) {
  const [state,setState] = useState<{path:string|null; offsets:number[]}>({path:null,offsets:[0]});
  const offsets = state.path === path ? state.offsets : [0];
  const offset = offsets[offsets.length-1];
  const page = useCoreCatalogPage(path && offset ? path+'&offset='+offset : path);
  const next = page.next;
  return {...page, offset,
    previous: offsets.length>1 ? () => setState({path,offsets:offsets.slice(0,-1)}) : undefined,
    forward: page.more && next !== undefined && next>offset ? () => setState({path,offsets:[...offsets,next]}) : undefined,
  };
}


// The player and the recommendation drawer share one ordered feed.
export function useRecommendationFeed(catalog: ReturnType<typeof useLoadCatalog>) {
  const {session, provider, remember} = catalog;
  const [feed, setFeed] = useState<{
    session: string; rows: Drama[]; next?: number; exhausted: boolean;
  }>();
  const [status, setStatus] = useState<LoadStatus>('idle');
  const active = useRef<AbortController | null>(null);
  useEffect(() => {
    setFeed(undefined);
    setStatus('idle');
    return () => {
      active.current?.abort();
      active.current = null;
    };
  }, [session]);

  const current = feed?.session === session ? feed : undefined;
  const dramas = current?.rows ?? catalog.dramas;
  const next = current ? current.next : catalog.next;
  const load = useCallback(async () => {
    if (!session || active.current || !dramas.length) return;
    const wire = new AbortController();
    active.current = wire;
    setStatus('loading');
    try {
      const rows = new Map(dramas.map(d => [d.id, d]));
      const filterIds = dramas.slice(-60).map(d => d.id).reverse().join(',');
      let offset = next ?? 0;
      // Skip duplicate-only pages, but don't loop forever on a stale feed.
      for (let attempt = 0; attempt < 3; attempt++) {
        const path = catalogPath('recommendations', {offset, filterIds});
        let page: CatalogReply;
        try {
          page = await api<CatalogReply>(path, {signal: wire.signal});
        } catch (error) {
          if (offset && error instanceof ApiError && error.status === 400) {
            offset = 0; // The server's short-lived continuation expired during playback.
            continue;
          }
          throw error;
        }
        if (wire.signal.aborted) return;
        const fresh = page.dramas.filter(validDrama).filter(d => !rows.has(d.id));
        for (const drama of fresh) rows.set(drama.id, drama);
        const following = page.more && page.next && page.next > offset ? page.next : undefined;
        if (fresh.length || (!following && !offset) || attempt === 2) {
          remember(fresh);
          setFeed({session, rows: [...rows.values()], next: following, exhausted: !fresh.length && !following});
          setStatus('ready');
          return;
        }
        offset = following ?? 0;
      }
      if (!wire.signal.aborted) setStatus('error');
    } catch {
      if (!wire.signal.aborted) setStatus('error');
    } finally {
      if (active.current === wire) active.current = null;
    }
  }, [session, dramas, next, remember]);
  return {dramas, status, load: provider === 'core' && !current?.exhausted ? load : undefined};
}
