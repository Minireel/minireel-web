import React, { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ShieldAlert } from 'lucide-react';
import { CatalogContext, CatalogRuntimeContext, catalogPath, canPlayEpisode, preferredEpisode,
  useCoreCatalogPage, useLoadCatalog, useRemoteCatalog } from './hooks/useCatalog';
import type { Drama } from './data/dramas';
import { useCinemaState } from './hooks/useCinemaState';
import { usePlatformStore } from './hooks/usePlatformStore';
import { DEMO_MODE } from './api/http';
import { TopNav, MobileBottomNav, MainTab } from './components/TopNav';
import { UnifiedPlayer } from './components/UnifiedPlayer';
import { CategoryView } from './components/CategoryView';
import { RankingsView } from './components/RankingsView';
import { DetailView } from './components/DetailView';
import { MineView } from './components/MineView';
import { SearchView } from './components/SearchView';
import { AuthModal } from './components/AuthModal';
import { AdminApp } from './components/AdminApp';

type ViewRoute =
  | { type: 'tab'; tab: MainTab }
  | { type: 'detail'; dramaId: string; fromTab: MainTab; fromSearch?: string; fromPlayer?: boolean; playerRoute?: ViewRoute }
  | { type: 'player'; dramaId: string; episode: number; backLabel: string; returnRoute: ViewRoute; wheelEnabled: boolean }
  | { type: 'search'; query: string; fromTab: MainTab };

const TAB_LABELS: Record<MainTab, string> = {
  recommend: '推荐',
  category: '分类',
  rankings: '榜单',
  mine: '我的',
};

function checkIsAdminPath(): boolean {
  const path = window.location.pathname.replace(/\/+$/, '');
  return path === '/admin' || path.startsWith('/admin/');
}

export function App() {
  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(checkIsAdminPath);

  useEffect(() => {
    const onPop = () => setIsAdminRoute(checkIsAdminPath());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigatePath = useCallback((path: string) => {
    window.history.pushState({}, '', path);
    setIsAdminRoute(path === '/admin' || path.startsWith('/admin/'));
    window.scrollTo({ top: 0 });
  }, []);

  const {
    users,
    inviteOnly,
    metrics,
    loading,
    connectionError,
    adminReady,
    adminError,
    busy,
    refreshAdmin,
    currentUser,
    inviteCodes,
    ipRules,
    security,
    logs,
    isCurrentIpBlocked,
    login,
    register,
    logout,
    toggleUserStatus,
    cycleUserRole,
    deleteUser,
    updateSecurity,
    generateInviteCodes,
    toggleInviteCodeStatus,
    deleteInviteCode,
    addIpRule,
    toggleIpRule,
    deleteIpRule,
  } = usePlatformStore(isAdminRoute);

  const {
    history,
    ready: cinemaReady,
    syncError,
    clearForLogout,
    favorites,
    liked,
    prefs,
    customComments,
    recordProgress,
    toggleFavorite,
    toggleLike,
    updatePrefs,
    removeHistoryItem,
  } = useCinemaState(currentUser?.id ?? null);

  const catalog = useLoadCatalog(!isAdminRoute && cinemaReady ? currentUser?.id ?? null : null);
  const [feed, setFeed] = useState<{session:string|null; offset:number; rows:Drama[]}>();
  const currentFeed = feed?.session === catalog.session ? feed : undefined;
  const moreFeed = useCoreCatalogPage(currentFeed ? catalogPath('recommendations',{offset:currentFeed.offset}) : null, catalog);
  const dramas = useMemo(() => currentFeed
    ? Array.from(new Map([...currentFeed.rows,...moreFeed.dramas].map(d=>[d.id,d])).values())
    : catalog.dramas, [currentFeed, moreFeed.dramas, catalog.dramas]);
  const nextFeed = currentFeed ? moreFeed.next : catalog.next;

  const [route, setRoute] = useState<ViewRoute>({ type: 'tab', tab: 'recommend' });
  const [recommendDramaId, setRecommendDramaId] = useState<string>('');
  const detailId = route.type === 'detail' || route.type === 'player' ? route.dramaId :
    route.type === 'tab' && route.tab === 'recommend' ? recommendDramaId || (dramas.find(d => preferredEpisode(d) !== undefined) ?? dramas[0])?.id : null;
  const detailQuery = useRemoteCatalog<{drama: Drama}>(
    catalog.session, catalog.provider === 'core',
    detailId ? catalogPath('detail', {id: detailId}) : null,
  );
  const allDramas = useMemo(() => {
    const index = new Map(dramas.map((d) => [d.id,d]));
    for (const [id, drama] of Object.entries(catalog.book)) index.set(id, drama);
    return Array.from(index.values());
  }, [dramas, catalog.book]);
  useEffect(() => {
    const drama = detailQuery.data?.drama;
    if (drama && drama.id === detailId) catalog.remember([drama]);
  }, [detailId, detailQuery.data, catalog.remember]);
  const [recommendEpisode, setRecommendEpisode] = useState<number>(1);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
    }, 2200);
  }, []);

  const handleToggleTheme = useCallback(() => {
    const next = prefs.theme === 'dark' ? 'light' : 'dark';
    updatePrefs({ theme: next });
    showToast(next === 'light' ? '已切换至柔光浅色模式' : '已切换至静谧暗色模式');
  }, [prefs.theme, updatePrefs, showToast]);

  const handleLogout = async () => {
    try {
      await clearForLogout();
      await logout();
      setRecommendDramaId('');
      setRecommendEpisode(1);
      setRoute({type:'tab',tab:'recommend'});
    } catch (error) {
      showToast(error instanceof Error ? error.message : '退出失败，请重试');
    }
  };

  useEffect(() => {
    if (syncError && cinemaReady) showToast(syncError);
  }, [syncError, cinemaReady, showToast]);

  const activeTab: MainTab = useMemo(() => {
    if (route.type === 'tab') return route.tab;
    if (route.type === 'detail') return route.fromTab;
    if (route.type === 'search') return route.fromTab;
    if (route.returnRoute.type === 'tab') return route.returnRoute.tab;
    if (route.returnRoute.type === 'detail') return route.returnRoute.fromTab;
    if (route.returnRoute.type === 'search') return route.returnRoute.fromTab;
    return 'recommend';
  }, [route]);

  const isImmersivePlayer =
    (route.type === 'tab' && route.tab === 'recommend') || route.type === 'player';

  const handleSelectTab = useCallback((tab: MainTab) => {
    setRoute({ type: 'tab', tab });
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const handleOpenDetail = useCallback(
    (dramaId: string) => {
      const fromPlayer = route.type === 'player' || (route.type === 'tab' && route.tab === 'recommend');
      const fromSearch = route.type === 'search' ? route.query :
        route.type === 'detail' ? route.fromSearch : undefined;
      setRoute({
        type: 'detail',
        dramaId,
        fromTab: activeTab,
        fromSearch,
        fromPlayer,
        playerRoute: route.type === 'player' ? route : undefined,
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [route, activeTab]
  );

  const handlePlayDrama = useCallback(
    (dramaId: string, episode = 1) => {
      const drama = allDramas.find((item) => item.id === dramaId);
      if (!drama || !canPlayEpisode(drama, episode)) {
        showToast('该集暂无片源');
        return;
      }
      if (route.type === 'tab' && route.tab === 'recommend') {
        setRecommendDramaId(dramaId);
        setRecommendEpisode(episode);
        return;
      }

      const backLabel =
        route.type === 'detail'
          ? '返回详情'
          : route.type === 'search'
            ? '返回搜索'
            : `返回${TAB_LABELS[activeTab]}`;

      setRoute({
        type: 'player',
        wheelEnabled: route.type === 'player' ? route.wheelEnabled :
          route.type === 'detail' && route.playerRoute?.type === 'player' ? route.playerRoute.wheelEnabled :
          route.type !== 'search' && !(route.type === 'detail' && route.fromSearch !== undefined) &&
          activeTab !== 'category' && activeTab !== 'rankings',
        dramaId,
        episode,
        backLabel,
        returnRoute: route.type === 'detail' && route.playerRoute ? {...route, playerRoute: undefined, fromPlayer: false} : route,
      });
    },
    [route, activeTab, allDramas, showToast]
  );

  const handleSearchSubmit = useCallback(
    (query: string) => {
      setRoute({
        type: 'search',
        query,
        fromTab: activeTab,
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [activeTab]
  );

  const handleClearSearch = useCallback(() => {
    if (route.type === 'search') {
      setRoute({ type: 'tab', tab: route.fromTab });
    }
  }, [route]);

  const activePlayerDrama = useMemo(() => {
    const id = route.type === 'player' ? route.dramaId : recommendDramaId;
    return allDramas.find((d) => d.id === (id || detailId)) ?? (route.type === 'player' ? undefined : dramas.find(d => preferredEpisode(d) !== undefined) ?? dramas[0]);
  }, [route, recommendDramaId, detailId, allDramas, dramas]);

  const activePlayerEpisode =
    route.type === 'player' ? route.episode :
      recommendDramaId ? recommendEpisode :
      activePlayerDrama ? preferredEpisode(activePlayerDrama, history[activePlayerDrama.id]?.episode) ?? 1 : 1;

  const activeDetailDrama = useMemo(() => {
    if (route.type !== 'detail') return null;
    if (detailQuery.data?.drama?.id === route.dramaId) return detailQuery.data.drama;
    return allDramas.find((d) => d.id === route.dramaId) ?? null;
  }, [route, allDramas, detailQuery.data]);

  // Standalone Hidden Admin Console at /admin
  if (isAdminRoute) {
    return (
      <>
        <AdminApp
          theme={prefs.theme}
          onToggleTheme={handleToggleTheme}
          currentUser={currentUser}
          adminReady={adminReady}
          loading={loading}
          busy={busy}
          adminError={adminError || connectionError}
          metrics={metrics}
          onLogin={login}
          onLogout={handleLogout}
          onRefreshAdmin={refreshAdmin}
          users={users}
          inviteCodes={inviteCodes}
          ipRules={ipRules}
          security={security}
          logs={logs}
          onToggleUserStatus={toggleUserStatus}
          onCycleUserRole={cycleUserRole}
          onDeleteUser={deleteUser}
          onUpdateSecurity={updateSecurity}
          onGenerateInviteCodes={generateInviteCodes}
          onToggleInviteCodeStatus={toggleInviteCodeStatus}
          onDeleteInviteCode={deleteInviteCode}
          onAddIpRule={addIpRule}
          onToggleIpRule={toggleIpRule}
          onDeleteIpRule={deleteIpRule}
          onOpenCinemaSite={() => navigatePath('/')}
          onToast={showToast}
        />
        <AnimatePresence>
          {toastMsg && (
            <motion.div
              initial={{ opacity: 0, y: -16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12, scale: 0.96 }}
              transition={{ duration: 0.22 }}
              className="pointer-events-none fixed top-6 left-1/2 -translate-x-1/2 z-50 glass-panel rounded-full px-5 py-2.5 text-xs font-medium text-ink-strong shadow-cinema"
            >
              {toastMsg}
            </motion.div>
          )}
        </AnimatePresence>
      </>
    );
  }

  // Live IP Restriction Enforcement Preview on Cinema Site
  if (isCurrentIpBlocked) {
    return (
      <div className="min-h-screen w-full bg-void text-ink flex items-center justify-center p-6">
        <div className="glass-panel max-w-md w-full rounded-[30px] p-8 text-center">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#D96B77]/15 text-[#D96B77]">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <h1 className="font-display text-2xl font-semibold text-ink-strong">
            当前网络访问受限
          </h1>
          <p className="mt-2.5 text-xs leading-relaxed text-ink-secondary">
            当前网络已被站点安全策略拦截。如需恢复，请联系管理员。
          </p>
        </div>
      </div>
    );
  }

  // Fail closed before mounting any catalog, recommendations or playback components.
  if (!DEMO_MODE && (!currentUser || !cinemaReady)) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-void text-ink">
        <button type="button" onClick={handleToggleTheme} className="glass-pill fixed top-6 right-6 z-[60] rounded-full px-4 py-2 text-xs text-ink-secondary" aria-label="切换外观">
          {prefs.theme === 'dark' ? '柔光浅色' : '静谧暗色'}
        </button>
        {(loading || currentUser) ? (
          <div className="glass-panel rounded-[30px] p-8 text-center" role="status">
            <p className="text-sm">{syncError ?? '正在准备私人放映厅…'}</p>
            {syncError && <button type="button" className="btn-primary-cinema mt-4 rounded-full px-4 py-2 text-xs" onClick={() => window.location.reload()}>重新连接</button>}
          </div>
        ) : <AuthModal
          open
          required
          initialMode="login"
          theme={prefs.theme}
          inviteOnly={inviteOnly}
          serviceError={connectionError}
          onClose={() => {}}
          onLogin={login}
          onRegister={register}
          onSuccess={showToast}
        />}
      </div>
    );
  }

  return (
    <CatalogRuntimeContext.Provider value={catalog}>
    <CatalogContext.Provider value={allDramas}>
    <div className="relative min-h-screen w-full bg-void text-ink overflow-x-hidden transition-colors duration-300">
      {DEMO_MODE && (
        <p className="fixed bottom-3 right-4 z-50 pointer-events-none rounded-full bg-void/80 px-2 py-1 text-[10px] text-ink-muted" role="status">
          私有设计预览 · 不接收账号或密码
        </p>
      )}
      {/* Top Floating Navigation (No /admin link anywhere) */}
      <TopNav
        activeTab={activeTab}
        isImmersivePlayer={isImmersivePlayer}
        theme={prefs.theme}
        currentUser={currentUser}
        onToggleTheme={handleToggleTheme}
        onSelectTab={handleSelectTab}
        searchQuery={route.type === 'search' ? route.query : ''}
        onSearchSubmit={handleSearchSubmit}
        onClearSearch={handleClearSearch}
      />

      {/* Main Viewport */}
      <main className={isImmersivePlayer ? 'h-screen w-full overflow-hidden' : 'min-h-screen w-full'}>
        <AnimatePresence mode="wait">
          {((isImmersivePlayer && !activePlayerDrama) || (route.type === 'detail' && !activeDetailDrama)) && (
            <div className="grid min-h-[70vh] place-items-center px-6 pt-24" role="status">
              <div className="glass-panel rounded-[28px] p-8 text-center">
                <h1 className="font-display text-xl text-ink-strong">
                  {route.type === 'detail' && detailQuery.status === 'loading' ? '正在加载剧集详情…' :
                    route.type === 'detail' && detailQuery.status === 'error' ? '暂时连不上详情服务' :
                    catalog.status === 'loading' ? '正在加载片库…' :
                    catalog.status === 'error' ? '暂时连不上片库' :
                    route.type === 'detail' || route.type === 'player' ? '此剧不在当前片库' : '暂无推荐剧集'}
                </h1>
                {route.type === 'detail' && detailQuery.status === 'error'
                  ? <button className="btn-primary-cinema mt-4 rounded-full px-4 py-2 text-xs" onClick={detailQuery.retry}>重新加载</button>
                  : catalog.status === 'error' && <button className="btn-primary-cinema mt-4 rounded-full px-4 py-2 text-xs" onClick={catalog.retry}>重新加载</button>}
                {route.type === 'detail' && <button className="glass-pill mt-4 ml-2 rounded-full px-4 py-2 text-xs" onClick={() =>
                  setRoute(route.playerRoute ?? (route.fromSearch ? {type:'search', query:route.fromSearch, fromTab:route.fromTab} : {type:'tab',tab:route.fromTab}))
                }>返回</button>}
              </div>
            </div>
          )}
          {/* 1. Recommend / Unified Global Player */}
          {isImmersivePlayer && activePlayerDrama && (
            <motion.div
              key="unified-player-shell"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.28 }}
              className="h-full w-full"
            >
              <UnifiedPlayer
                wheelEnabled={route.type !== 'player' || route.wheelEnabled}
                drama={activePlayerDrama}
                episode={activePlayerEpisode}
                queue={route.type === 'player' && !dramas.some(d => d.id === activePlayerDrama.id) ? [activePlayerDrama,...dramas] : dramas}
                backLabel={route.type === 'player' ? route.backLabel : undefined}
                onBack={
                  route.type === 'player'
                    ? () => setRoute(route.returnRoute)
                    : undefined
                }
                onSelectDrama={(dramaId, ep = 1) => {
                  if (route.type === 'player') {
                    setRoute({ ...route, dramaId, episode: ep });
                  } else {
                    setRecommendDramaId(dramaId);
                    setRecommendEpisode(ep);
                  }
                }}
                onSelectEpisode={(ep) => {
                  if (route.type === 'player') {
                    setRoute({ ...route, episode: ep });
                  } else {
                    setRecommendDramaId(activePlayerDrama.id);
                    setRecommendEpisode(ep);
                  }
                }}
                onOpenDetail={handleOpenDetail}
                isLiked={liked.includes(activePlayerDrama.id)}
                onToggleLike={toggleLike}
                isFavorite={favorites.includes(activePlayerDrama.id)}
                onToggleFavorite={toggleFavorite}
                prefs={prefs}
                onUpdatePrefs={updatePrefs}
                history={history}
                onRecordProgress={recordProgress}
                customComments={customComments[activePlayerDrama.id] ?? []}
                feedStatus={moreFeed.status}
                moreRecommendations={moreFeed.status === 'error' ? moreFeed.retry :
                  nextFeed && dramas.length < 300 ? () => setFeed({session:catalog.session,offset:nextFeed,rows:dramas}) : undefined}
                onToast={showToast}
              />
            </motion.div>
          )}

          {/* 2. Category Page */}
          {route.type === 'tab' && route.tab === 'category' && (
            <motion.div
              key="category-page"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.28 }}
            >
              <CategoryView
                favorites={favorites}
                onToggleFavorite={toggleFavorite}
                onPlayDrama={handlePlayDrama}
                onOpenDetail={handleOpenDetail}
                onToast={showToast}
              />
            </motion.div>
          )}

          {/* 3. Rankings Page */}
          {route.type === 'tab' && route.tab === 'rankings' && (
            <motion.div
              key="rankings-page"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.28 }}
            >
              <RankingsView
                onPlayDrama={handlePlayDrama}
                onOpenDetail={handleOpenDetail}
              />
            </motion.div>
          )}

          {/* 4. Mine Page */}
          {route.type === 'tab' && route.tab === 'mine' && (
            <motion.div
              key="mine-page"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.28 }}
            >
              <MineView
                currentUser={currentUser}
                onLogout={handleLogout}
                history={history}
                favorites={favorites}
                prefs={prefs}
                onUpdatePrefs={updatePrefs}
                onToggleFavorite={toggleFavorite}
                onRemoveHistory={removeHistoryItem}
                onPlayDrama={handlePlayDrama}
                onOpenDetail={handleOpenDetail}
                onGoRecommend={() => handleSelectTab('recommend')}
                onToast={showToast}
              />
            </motion.div>
          )}

          {/* 5. Secondary Page: Drama Detail */}
          {route.type === 'detail' && activeDetailDrama && (
            <DetailView
              key={`detail-${activeDetailDrama.id}`}
              drama={activeDetailDrama}
              metadataStatus={catalog.provider === 'core' ? detailQuery.status : undefined}
              onRetryMetadata={detailQuery.retry}
              backLabel={
                route.fromSearch
                  ? `返回搜索「${route.fromSearch}」`
                  : route.fromPlayer
                    ? '返回放映画面'
                    : `返回${TAB_LABELS[route.fromTab]}`
              }
              onBack={() => {
                if (route.fromSearch) {
                  setRoute({
                    type: 'search',
                    query: route.fromSearch,
                    fromTab: route.fromTab,
                  });
                } else {
                  setRoute({ type: 'tab', tab: route.fromTab });
                }
              }}
              watchRecord={history[activeDetailDrama.id]}
              isFavorite={favorites.includes(activeDetailDrama.id)}
              favorites={favorites}
              onToggleFavorite={toggleFavorite}
              onPlayEpisode={(dramaId, ep) => handlePlayDrama(dramaId, ep)}
              onOpenDetail={handleOpenDetail}
              onToast={showToast}
            />
          )}

          {/* 6. Search Results Page */}
          {route.type === 'search' && (
            <motion.div
              key={`search-${route.query}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
            >
              <SearchView
                query={route.query}
                onSearch={handleSearchSubmit}
                onBack={() => setRoute({ type: 'tab', tab: route.fromTab })}
                onPlayDrama={handlePlayDrama}
                onOpenDetail={handleOpenDetail}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Mobile Floating Bottom Navigation */}
      <MobileBottomNav activeTab={activeTab} onSelectTab={handleSelectTab} />

      {/* Subtle Floating Toast */}
      <AnimatePresence>
        {toastMsg && (
          <motion.div
            initial={{ opacity: 0, y: -16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.96 }}
            transition={{ duration: 0.22 }}
            className="pointer-events-none fixed top-24 left-1/2 -translate-x-1/2 z-50 glass-panel rounded-full px-5 py-2.5 text-xs font-medium text-ink-strong shadow-cinema"
          >
            {toastMsg}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
    </CatalogContext.Provider>
    </CatalogRuntimeContext.Provider>
  );
}

export default App;
