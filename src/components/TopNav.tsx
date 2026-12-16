import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, X, Flame, Sparkles, Sun, Moon, User } from 'lucide-react';
import { MiniReelLogo } from './MiniReelLogo';
import { useCatalogSuggestions } from '../hooks/useCatalog';
import { PlatformUser } from '../hooks/usePlatformStore';

export type MainTab = 'recommend' | 'category' | 'rankings' | 'mine';

interface TopNavProps {
  activeTab: MainTab;
  isImmersivePlayer: boolean;
  theme: 'dark' | 'light';
  currentUser: PlatformUser | null;
  onToggleTheme: () => void;
  onSelectTab: (tab: MainTab) => void;
  searchQuery: string;
  onSearchSubmit: (query: string) => void;
  onClearSearch: () => void;
}

const LEFT_NAV_ITEMS: { id: MainTab; label: string }[] = [
  { id: 'recommend', label: '推荐' },
  { id: 'category', label: '分类' },
  { id: 'rankings', label: '榜单' },
];

const MOBILE_NAV_ITEMS: { id: MainTab; label: string }[] = [
  { id: 'recommend', label: '推荐' },
  { id: 'category', label: '分类' },
  { id: 'rankings', label: '榜单' },
  { id: 'mine', label: '我的' },
];

export const TopNav: React.FC<TopNavProps> = ({
  activeTab,
  isImmersivePlayer,
  theme,
  currentUser,
  onToggleTheme,
  onSelectTab,
  searchQuery,
  onSearchSubmit,
  onClearSearch,
}) => {
  const [inputVal, setInputVal] = useState(searchQuery);
  const [focused, setFocused] = useState(false);
  const suggestions = useCatalogSuggestions(inputVal, focused);
  const inputRef = useRef<HTMLInputElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setInputVal(searchQuery);
  }, [searchQuery]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === '/' || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        setFocused(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = inputVal.trim();
    if (!q) return;
    setFocused(false);
    inputRef.current?.blur();
    onSearchSubmit(q);
  };

  return (
    <header
      className="fixed top-0 inset-x-0 z-40 h-20 px-4 md:px-7 flex items-center justify-between gap-4 pointer-events-none transition-colors duration-300"
      style={{
        background: isImmersivePlayer
          ? 'var(--header-bg-immersive)'
          : 'var(--header-bg-page)',
      }}
    >
      {/* Left: Brand Logo + Primary Content Navigation (推荐 / 分类 / 榜单) */}
      <div className="pointer-events-auto flex items-center gap-6">
        <button
          onClick={() => onSelectTab('recommend')}
          className="group flex items-center focus:outline-none cursor-pointer transition-all active:scale-95 opacity-95 hover:opacity-100"
          aria-label="MiniReel 首页"
        >
          <MiniReelLogo height={28} theme={theme} />
        </button>

        <nav className="hidden sm:flex items-center gap-1 rounded-full bg-subtle p-1 backdrop-blur-xl shadow-card">
          {LEFT_NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelectTab(item.id)}
                className={`relative rounded-full px-4 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
                  active ? 'text-[var(--pill-active-ink)]' : 'text-ink-secondary hover:text-ink-strong'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="topNavActivePill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full pill-active-cinema"
                  />
                )}
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Right: Search + Theme Toggle + 「我的」 & Auth */}
      <div className="pointer-events-auto flex items-center gap-2.5">
        <div ref={boxRef} className="relative">
          <form
            onSubmit={handleSubmit}
            className={`flex items-center gap-2.5 rounded-full px-3.5 py-2 transition-all duration-300 ${
              focused
                ? 'w-48 sm:w-64 md:w-72 bg-surface shadow-cinema'
                : 'w-32 sm:w-48 md:w-56 bg-subtle hover-bg-subtle backdrop-blur-xl'
            }`}
          >
            <Search
              className={`h-4 w-4 shrink-0 transition-colors ${
                focused ? 'text-ink-strong' : 'text-ink-secondary'
              }`}
            />
            <input
              ref={inputRef}
              type="text"
              value={inputVal}
              onFocus={() => setFocused(true)}
              onChange={(e) => setInputVal(e.target.value)}
              placeholder="搜剧名、题材..."
              className="w-full bg-transparent text-xs md:text-sm text-ink placeholder:text-ink-muted focus:outline-none"
            />
            {inputVal ? (
              <button
                type="button"
                onClick={() => {
                  setInputVal('');
                  onClearSearch();
                }}
                className="text-ink-secondary hover:text-ink-strong cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : (
              <span className="hidden lg:inline rounded-md bg-subtle px-1.5 py-0.5 text-[10px] text-ink-muted">
                /
              </span>
            )}
          </form>

          {/* Hot Search Popover */}
          <AnimatePresence>
            {focused && suggestions.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 10, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.98 }}
                transition={{ duration: 0.22 }}
                className="glass-panel absolute top-13 right-0 w-72 sm:w-80 rounded-[22px] p-4 z-50"
              >
                <div className="mb-3 flex items-center gap-1.5 text-xs font-medium text-ink-secondary">
                  <Flame className="h-3.5 w-3.5 text-accent-mist" />
                  <span>{inputVal.trim() ? '搜索联想' : '大家都在搜'}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {suggestions.map((kw) => (
                    <button
                      key={kw}
                      type="button"
                      onClick={() => {
                        setInputVal(kw);
                        setFocused(false);
                        onSearchSubmit(kw);
                      }}
                      className="rounded-full bg-subtle hover-bg-subtle hover:text-ink-strong px-3 py-1.5 text-xs text-ink transition-colors cursor-pointer"
                    >
                      {kw}
                    </button>
                  ))}
                </div>
                <div className="mt-4 flex items-center gap-1.5 text-[11px] text-ink-muted">
                  <Sparkles className="h-3 w-3 text-accent-mist" />
                  <span>在推荐页可使用 ↑ ↓ 方向键或滚轮切换剧集</span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Glare-Free Light / Dark Theme Toggle */}
        <motion.button
          whileTap={{ scale: 0.92 }}
          onClick={onToggleTheme}
          title={theme === 'dark' ? '切换柔光浅色模式' : '切换静谧暗色模式'}
          className="glass-pill flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-ink-secondary hover:text-ink-strong transition-colors cursor-pointer"
        >
          <AnimatePresence mode="wait" initial={false}>
            {theme === 'dark' ? (
              <motion.span
                key="sun"
                initial={{ opacity: 0, rotate: -35, scale: 0.8 }}
                animate={{ opacity: 1, rotate: 0, scale: 1 }}
                exit={{ opacity: 0, rotate: 35, scale: 0.8 }}
                transition={{ duration: 0.2 }}
                className="flex items-center gap-1.5"
              >
                <Sun className="h-3.5 w-3.5 text-accent-mist" />
                <span className="hidden lg:inline">浅色</span>
              </motion.span>
            ) : (
              <motion.span
                key="moon"
                initial={{ opacity: 0, rotate: 35, scale: 0.8 }}
                animate={{ opacity: 1, rotate: 0, scale: 1 }}
                exit={{ opacity: 0, rotate: -35, scale: 0.8 }}
                transition={{ duration: 0.2 }}
                className="flex items-center gap-1.5"
              >
                <Moon className="h-3.5 w-3.5 text-accent-mist" />
                <span className="hidden lg:inline">暗色</span>
              </motion.span>
            )}
          </AnimatePresence>
        </motion.button>

        {/* 「我的」 Right Next to Theme Toggle */}
        <button
          onClick={() => onSelectTab('mine')}
          className={`flex h-9 items-center gap-2 rounded-full px-3 text-xs font-medium transition-all cursor-pointer ${
            activeTab === 'mine'
              ? 'btn-primary-cinema'
              : 'glass-pill text-ink-secondary hover:text-ink-strong'
          }`}
        >
          {currentUser ? (
            <>
              <span
                className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-semibold ${
                  activeTab === 'mine'
                    ? 'bg-white/20 text-current'
                    : 'bg-elevated text-ink-strong'
                }`}
              >
                {currentUser.nickname.slice(0, 1)}
              </span>
              <span className="hidden sm:inline">我的</span>
            </>
          ) : (
            <>
              <User className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">我的</span>
            </>
          )}
        </button>

      </div>
    </header>
  );
};

export const MobileBottomNav: React.FC<{
  activeTab: MainTab;
  onSelectTab: (tab: MainTab) => void;
}> = ({ activeTab, onSelectTab }) => {
  return (
    <div className="sm:hidden fixed bottom-4 left-1/2 -translate-x-1/2 z-40 glass-panel rounded-full p-1.5 flex items-center gap-1">
      {MOBILE_NAV_ITEMS.map((item) => {
        const active = activeTab === item.id;
        return (
          <button
            key={item.id}
            onClick={() => onSelectTab(item.id)}
            className={`relative rounded-full px-4 py-2 text-xs font-medium transition-colors cursor-pointer ${
              active ? 'text-[var(--pill-active-ink)]' : 'text-ink-secondary'
            }`}
          >
            {active && (
              <motion.span
                layoutId="mobileNavPill"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-full pill-active-cinema"
              />
            )}
            <span className="relative z-10">{item.label}</span>
          </button>
        );
      })}
    </div>
  );
};
