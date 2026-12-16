import React, { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Activity,
  Users,
  KeyRound,
  ShieldAlert,
  Sun,
  Moon,
  LogOut,
  Search,
  Copy,
  Check,
  Plus,
  Ban,
  CheckCircle2,
  Trash2,
  ExternalLink,
  Sparkles,
  Globe,
  Lock,
  ShieldCheck,
  Flame,
  Eye,
  Clock,
  Info,
} from 'lucide-react';
import { MiniReelLogo } from './MiniReelLogo';
import { DRAMAS } from '../data/dramas';
import { DEMO_MODE } from '../api/http';
import { AdminAbout } from './AdminAbout';
import {
  AdminMetrics,
  InviteCode,
  IpRule,
  PlatformUser,
  SecurityConfig,
  ActivityLog,
} from '../hooks/usePlatformStore';

type AdminSection = 'overview' | 'users' | 'invites' | 'security' | 'about';
type TimeRange = '24h' | '7d' | '30d';

const dateLabel = (value: string | undefined, fallback = '—') => {
  if (!value) return fallback;
  if (!/^\d{4}-\d{2}-\d{2}T/.test(value)) return value;
  const date = new Date(value);
  return Number.isFinite(date.getTime())
    ? new Intl.DateTimeFormat('zh-CN', {dateStyle: 'short', timeStyle: 'short'}).format(date)
    : fallback;
};

interface AdminAppProps {
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  users: PlatformUser[];
  inviteCodes: InviteCode[];
  ipRules: IpRule[];
  security: SecurityConfig;
  logs: ActivityLog[];
  currentUser: PlatformUser | null;
  adminReady: boolean;
  loading: boolean;
  busy: boolean;
  adminError: string | null;
  metrics: AdminMetrics | null;
  visitorIp?: string;
  onLogin: (account: string, password: string) => Promise<{ok: boolean; error?: string; user?: PlatformUser}>;
  onLogout: () => Promise<void>;
  onRefreshAdmin: () => Promise<void>;
  onToggleUserStatus: (id: string) => Promise<string>;
  onCycleUserRole: (id: string) => Promise<string>;
  onDeleteUser: (id: string) => Promise<string>;
  onUpdateSecurity: (patch: Partial<SecurityConfig>) => Promise<string>;
  onGenerateInviteCodes: (
    count: number,
    prefix: string,
    expiresAt: string,
    note: string
  ) => Promise<string>;
  onToggleInviteCodeStatus: (id: string) => Promise<string>;
  onDeleteInviteCode: (id: string) => Promise<string>;
  onAddIpRule: (
    ip: string,
    mode: IpRule['mode'],
    reason: string,
    expiresAt: string
  ) => Promise<string>;
  onToggleIpRule: (id: string) => Promise<string>;
  onDeleteIpRule: (id: string) => Promise<string>;
  onOpenCinemaSite: () => void;
  onToast: (msg: string) => void;
}

const TRAFFIC_DATA: Record<TimeRange, { label: string; views: number; concurrent: number }[]> = {
  '24h': [
    { label: '00:00', views: 1420, concurrent: 186 },
    { label: '03:00', views: 860, concurrent: 94 },
    { label: '06:00', views: 640, concurrent: 72 },
    { label: '09:00', views: 1580, concurrent: 215 },
    { label: '12:00', views: 2740, concurrent: 368 },
    { label: '15:00', views: 2390, concurrent: 312 },
    { label: '18:00', views: 3420, concurrent: 465 },
    { label: '21:00', views: 4860, concurrent: 642 },
    { label: '23:00', views: 4120, concurrent: 538 },
  ],
  '7d': [
    { label: '周一', views: 18400, concurrent: 480 },
    { label: '周二', views: 21200, concurrent: 520 },
    { label: '周三', views: 19800, concurrent: 510 },
    { label: '周四', views: 24600, concurrent: 590 },
    { label: '周五', views: 29400, concurrent: 710 },
    { label: '周六', views: 36800, concurrent: 860 },
    { label: '周日', views: 34200, concurrent: 820 },
  ],
  '30d': [
    { label: '第1周', views: 124000, concurrent: 540 },
    { label: '第2周', views: 148000, concurrent: 610 },
    { label: '第3周', views: 172000, concurrent: 690 },
    { label: '第4周', views: 196000, concurrent: 785 },
  ],
};

export const AdminApp: React.FC<AdminAppProps> = ({
  theme,
  onToggleTheme,
  users,
  inviteCodes,
  ipRules,
  security,
  logs,
  currentUser,
  adminReady,
  loading,
  busy,
  adminError,
  metrics,
  visitorIp,
  onLogin,
  onLogout,
  onRefreshAdmin,
  onToggleUserStatus,
  onCycleUserRole,
  onDeleteUser,
  onUpdateSecurity,
  onGenerateInviteCodes,
  onToggleInviteCodeStatus,
  onDeleteInviteCode,
  onAddIpRule,
  onToggleIpRule,
  onDeleteIpRule,
  onOpenCinemaSite,
  onToast,
}) => {
  const authed = DEMO_MODE || (currentUser?.role === 'admin' && adminReady);
  const [adminAccount, setAdminAccount] = useState('');
  const [adminPass, setAdminPass] = useState('');
  const [authErr, setAuthErr] = useState<string | null>(null);
  const [authPending, setAuthPending] = useState(false);

  const [section, setSection] = useState<AdminSection>('overview');
  const [timeRange, setTimeRange] = useState<TimeRange>('24h');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  // Users filter
  const [userSearch, setUserSearch] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState<'all' | 'active' | 'banned'>('all');

  // Invite code generator form
  const [genCount, setGenCount] = useState<number>(3);
  const [genPrefix, setGenPrefix] = useState('MR');
  const [genExpire, setGenExpire] = useState('30 天内有效');
  const [genNote, setGenNote] = useState('内测好友码');
  const [codeFilter, setCodeFilter] = useState<'all' | InviteCode['status']>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // IP rule form
  const [newIp, setNewIp] = useState('');
  const [newIpMode, setNewIpMode] = useState<IpRule['mode']>('block');
  const [newIpReason, setNewIpReason] = useState('');
  const [newIpExpire, setNewIpExpire] = useState('永久生效');
  const [maxReqDraft, setMaxReqDraft] = useState(security.maxReqPerMin);
  const [maxConcurrentDraft, setMaxConcurrentDraft] = useState(security.maxConcurrentPerIp);
  useEffect(() => setMaxReqDraft(security.maxReqPerMin), [security.maxReqPerMin]);
  useEffect(() => setMaxConcurrentDraft(security.maxConcurrentPerIp), [security.maxConcurrentPerIp]);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authPending) return;
    setAuthErr(null);
    setAuthPending(true);
    try {
      const result = await onLogin(adminAccount, adminPass);
      setAdminPass('');
      if (!result.ok) setAuthErr(result.error ?? '登录失败');
      else if (result.user?.role !== 'admin') setAuthErr('这个账号没有管理权限。');
    } finally {
      setAuthPending(false);
    }
  };

  const handleAdminLogout = async () => {
    try { await onLogout(); } catch (error) {
      onToast(error instanceof Error ? error.message : '退出失败，请重试');
    }
  };

  const run = async (action: Promise<string>) => {
    try { onToast(await action); return true; }
    catch (error) {
      onToast(error instanceof Error ? error.message : '操作未完成，请重试');
      return false;
    }
  };

  const copyText = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      onToast('邀请码已复制');
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1600);
    } catch {
      onToast('无法访问剪贴板，请手动复制邀请码');
    }
  };

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (userStatusFilter !== 'all' && u.status !== userStatusFilter) return false;
      if (!q) return true;
      return (
        u.username.toLowerCase().includes(q) ||
        u.nickname.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.ip ?? '').includes(q)
      );
    });
  }, [users, userSearch, userStatusFilter]);

  const filteredCodes = useMemo(
    () => inviteCodes.filter((c) => (codeFilter === 'all' ? true : c.status === codeFilter)),
    [inviteCodes, codeFilter]
  );

  const unusedCodeCount = inviteCodes.filter((c) => c.status === 'unused').length;
  const activeBlocksCount = ipRules.filter((r) => r.active && r.mode === 'block').length;
  const totalBlockedHits = (metrics?.blockedRequests ?? ipRules
    .filter((r) => r.mode === 'block')
    .reduce((acc, r) => acc + r.hits, 0));

  // Admin Gate Preview Screen
  if (!authed) {
    return (
      <div className="min-h-screen w-full bg-void text-ink flex flex-col items-center justify-center p-6 relative overflow-hidden">
        <div
          className="pointer-events-none fixed inset-0 -z-10"
          style={{ background: 'var(--top-wash)' }}
        />

        <button
          onClick={onToggleTheme}
          className="glass-pill fixed top-6 right-6 flex h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-medium text-ink-secondary hover:text-ink-strong transition-colors cursor-pointer"
        >
          {theme === 'dark' ? (
            <>
              <Sun className="h-3.5 w-3.5 text-accent-mist" />
              <span>柔光浅色</span>
            </>
          ) : (
            <>
              <Moon className="h-3.5 w-3.5 text-accent-mist" />
              <span>静谧暗色</span>
            </>
          )}
        </button>

        <motion.div
          initial={{ opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="glass-panel w-full max-w-[400px] rounded-[30px] p-8"
        >
          <div className="flex items-center justify-between mb-6">
            <MiniReelLogo height={26} theme={theme} />
            <span className="rounded-full bg-chip px-3 py-1 text-[10px] font-semibold tracking-[0.18em] text-accent-mist">
              ADMIN
            </span>
          </div>

          <h1 className="font-display text-2xl font-semibold text-ink-strong">
            私有放映站控制台
          </h1>
          <p className="mt-1.5 text-xs text-ink-secondary">
            仅限具有管理权限的站点账号访问
          </p>

          {currentUser?.role === 'admin' ? (
            <div className="mt-6 space-y-3 text-xs text-ink-secondary">
              <div role="status">{adminError ?? '正在验证管理权限…'}</div>
              {adminError && <button type="button" onClick={onRefreshAdmin} className="btn-primary-cinema rounded-full px-4 py-2">重新连接</button>}
            </div>
          ) : <form onSubmit={handleAdminLogin} className="mt-6 flex flex-col gap-3.5">
            <div className="flex items-center gap-3 rounded-2xl bg-subtle px-4 py-3">
              <Users className="h-4 w-4 text-ink-muted" />
              <input
                type="text"
                required
                autoComplete="username"
                aria-label="管理员账号"
                value={adminAccount}
                onChange={(e) => setAdminAccount(e.target.value)}
                placeholder="管理员账号"
                className="w-full bg-transparent text-sm text-ink focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-3 rounded-2xl bg-subtle px-4 py-3">
              <Lock className="h-4 w-4 text-ink-muted" />
              <input
                type="password"
                required
                autoComplete="current-password"
                aria-label="密码"
                value={adminPass}
                onChange={(e) => setAdminPass(e.target.value)}
                placeholder="密码"
                className="w-full bg-transparent text-sm text-ink focus:outline-none"
              />
            </div>

            {(authErr || adminError) && (
              <div className="rounded-2xl bg-[#D96B77]/15 px-3.5 py-2 text-xs text-[#D96B77]">
                {authErr || adminError}
              </div>
            )}

            <button
              type="submit"
              disabled={authPending || loading}
              className="btn-primary-cinema mt-2 w-full rounded-full py-3 text-sm font-semibold cursor-pointer"
            >
              {authPending || loading ? '正在验证…' : '进入管理后台'}
            </button>

            <div className="mt-2 flex items-center justify-between text-[11px] text-ink-muted px-1">
              <span />
              <button
                type="button"
                onClick={onOpenCinemaSite}
                className="hover:text-ink-strong transition-colors cursor-pointer"
              >
                返回影视站 →
              </button>
            </div>
          </form>}
        </motion.div>
      </div>
    );
  }

  const points = DEMO_MODE ? TRAFFIC_DATA[timeRange] : (metrics?.watchTrend?.[
    timeRange === '24h' ? '24' : timeRange === '7d' ? '168' : '720'
  ] ?? []).map((pt) => ({
    label: new Intl.DateTimeFormat('zh-CN', timeRange === '24h'
      ? {hour:'2-digit', minute:'2-digit', hourCycle:'h23'} : {month:'numeric',day:'numeric'}).format(new Date(pt.time)),
    views: pt.plays,
    concurrent: pt.viewers,
  }));
  const maxViews = Math.max(1, ...points.map((s) => s.views));
  const chartPoints = points.map((pt, i) => ({
    ...pt,
    x: points.length === 1 ? 300 : (i / (points.length - 1)) * 560 + 20,
    y: 175 - (pt.views / maxViews) * 135,
  }));
  const linePath = chartPoints
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath = chartPoints.length ? `${linePath} L ${chartPoints.at(-1)!.x.toFixed(1)} 190 L ${chartPoints[0].x.toFixed(1)} 190 Z` : '';
  const topShows = DEMO_MODE
    ? DRAMAS.slice(0, 5).map((drama) => ({id: drama.id, name: drama.shortTitle, display: drama.heat, plays: drama.heatValue}))
    : (metrics?.topShows ?? []).slice(0, 5).map((show) => ({
        id: show.dramaId, name: show.title ?? show.dramaId,
        display: String(show.plays ?? 0), plays: show.plays ?? 0,
      }));

  return (
    <div className="min-h-screen w-full bg-void text-ink flex flex-col lg:flex-row gap-5 p-4 md:p-6 transition-colors duration-300">
      {/* Floating Left Navigation Rail (Zero divider lines) */}
      <aside className="lg:w-64 shrink-0 flex flex-col justify-between rounded-[28px] bg-surface p-5 shadow-cinema">
        <div>
          <div className="flex items-center justify-between mb-7 px-1">
            <MiniReelLogo height={24} theme={theme} />
            <span className="rounded-full bg-chip px-2.5 py-0.5 text-[10px] font-semibold tracking-[0.16em] text-accent-mist">
              ADMIN
            </span>
          </div>

          <nav className="flex lg:flex-col gap-1.5 overflow-x-auto no-scrollbar">
            {(
              [
                { id: 'overview', label: '数据监控', icon: Activity },
                { id: 'users', label: '用户管理', icon: Users, badge: String(users.length) },
                {
                  id: 'invites',
                  label: '邀请码系统',
                  icon: KeyRound,
                  badge: security.inviteOnly ? '开启' : '关闭',
                },
                {
                  id: 'security',
                  label: 'IP 限制与安全',
                  icon: ShieldAlert,
                  badge: String(activeBlocksCount),
                },
                { id: 'about', label: '关于', icon: Info },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setSection(item.id)}
                  className={`relative flex shrink-0 items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs md:text-sm font-medium transition-colors cursor-pointer ${
                    active
                      ? 'text-[var(--pill-active-ink)]'
                      : 'text-ink-secondary hover:text-ink-strong hover-bg-subtle'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="adminSidebarPill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-2xl pill-active-cinema"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-2.5">
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </span>
                  {'badge' in item && (
                    <span className="relative z-10 rounded-full bg-subtle px-2 py-0.5 text-[10px] text-ink-secondary">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Quick Controls */}
        <div className="mt-6 hidden lg:flex flex-col gap-2">
          <div className="rounded-2xl bg-subtle p-3.5 mb-1">
            <div className="flex items-center gap-2 text-xs font-medium text-ink-strong">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>{DEMO_MODE ? '设计预览 · 仅供查看' : '管理接口已连接'}</span>
            </div>
            <p className="mt-1 text-[11px] text-ink-muted">
              {DEMO_MODE ? '下方统计为示例数据' : visitorIp ? `当前来源：${visitorIp}` : '统计以本站收到的事件为准'}
            </p>
          </div>

          <button
            onClick={onToggleTheme}
            className="flex items-center justify-between rounded-2xl bg-subtle hover-bg-subtle px-4 py-2.5 text-xs font-medium text-ink-secondary hover:text-ink-strong transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2">
              {theme === 'dark' ? <Sun className="h-3.5 w-3.5 text-accent-mist" /> : <Moon className="h-3.5 w-3.5 text-accent-mist" />}
              <span>{theme === 'dark' ? '柔光浅色' : '静谧暗色'}</span>
            </span>
            <span className="text-[10px] text-ink-muted">切换</span>
          </button>

          <button
            onClick={onOpenCinemaSite}
            className="flex items-center justify-between rounded-2xl bg-subtle hover-bg-subtle px-4 py-2.5 text-xs font-medium text-ink-secondary hover:text-ink-strong transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <ExternalLink className="h-3.5 w-3.5" />
              <span>打开影视站</span>
            </span>
            <span className="text-[10px] text-ink-muted">/</span>
          </button>

          {!DEMO_MODE && <button
            onClick={handleAdminLogout}
            className="flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-medium text-ink-muted hover:text-[#D96B77] transition-colors cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>锁定退出</span>
          </button>}
        </div>
      </aside>

      {/* Main Admin Workspace */}
      <main className="flex-1 min-w-0 flex flex-col gap-6 pb-8">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-[26px] bg-surface px-6 py-4 shadow-card">
          <div>
            <h1 className="font-display text-xl md:text-2xl font-semibold text-ink-strong">
              {section === 'overview' && '实时数据监控'}
              {section === 'users' && '用户与权限管理'}
              {section === 'invites' && '邀请码与注册策略'}
              {section === 'security' && 'IP 限制与流量防护'}
              {section === 'about' && '关于 MiniReel'}
            </h1>
            <p className="mt-0.5 text-xs text-ink-secondary">
              {DEMO_MODE ? '私有设计预览 · 示例数据，管理操作只读' : section === 'about' ? '查看运行版本，管理站点和片库服务更新' : '设置通过站点后端保存；统计来自真实观影事件'}
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={onToggleTheme}
              className="lg:hidden glass-pill flex h-9 w-9 items-center justify-center rounded-full text-ink-secondary cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              onClick={onOpenCinemaSite}
              className="btn-primary-cinema inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>预览影视站</span>
            </button>
          </div>
        </header>

        {section === 'about' && <AdminAbout />}

        {/* SECTION 1: OVERVIEW TELEMETRY */}
        {section === 'overview' && (
          <motion.div
            key="sec-overview"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col gap-6"
          >
            {/* 4 KPI Cards */}
            <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
              {[
                {
                  label: '实时在线观影',
                  value: DEMO_MODE ? '642' : (metrics?.activeViewers ?? 0).toLocaleString(),
                  delta: DEMO_MODE ? '+18.4%' : '近期活跃',
                  sub: DEMO_MODE ? '峰值并发 860 路流' : '根据近期观看进度估算',
                  icon: Eye,
                },
                {
                  label: '今日播放次数',
                  value: DEMO_MODE ? '26,480' : (metrics?.playsToday ?? 0).toLocaleString(),
                  delta: DEMO_MODE ? '+24.1%' : '本站采集',
                  sub: DEMO_MODE ? '平均完播率 84.6%' : '仅统计本站记录的播放',
                  icon: Flame,
                },
                {
                  label: '注册用户总数',
                  value: String(users.length),
                  delta: security.inviteOnly ? '邀请制' : '开放中',
                  sub: `可用邀请码 ${unusedCodeCount} 枚`,
                  icon: Users,
                },
                {
                  label: '累计异常拦截',
                  value: totalBlockedHits.toLocaleString(),
                  delta: `${activeBlocksCount} 条生效`,
                  sub: security.rateLimitEnabled ? '限流防护已启用' : '限流已暂停',
                  icon: ShieldCheck,
                },
              ].map((kpi) => {
                const Icon = kpi.icon;
                return (
                  <div
                    key={kpi.label}
                    className="rounded-[26px] bg-surface p-5 shadow-card flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-ink-secondary">{kpi.label}</span>
                      <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-subtle text-accent-mist">
                        <Icon className="h-4 w-4" />
                      </div>
                    </div>
                    <div className="flex items-baseline gap-2.5">
                      <span className="text-2xl md:text-3xl font-semibold text-ink-strong tabular-nums">
                        {kpi.value}
                      </span>
                      <span className="rounded-full bg-chip px-2 py-0.5 text-[10px] font-medium text-accent-mist">
                        {kpi.delta}
                      </span>
                    </div>
                    <div className="text-[11px] text-ink-muted">{kpi.sub}</div>
                  </div>
                );
              })}
            </div>

            {/* Traffic Chart + Live Activity */}
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
              {/* Interactive Smooth Area Chart */}
              <div className="xl:col-span-2 rounded-[28px] bg-surface p-6 shadow-cinema flex flex-col justify-between">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                  <div>
                    <h2 className="text-base font-semibold text-ink-strong">
                      观影流量与播放趋势
                    </h2>
                    <p className="text-xs text-ink-muted mt-0.5">
                      {DEMO_MODE ? '悬停数据节点查看精确时段播放量与在线并发' : '悬停查看本站各时段播放量与观影人数'}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 rounded-full bg-subtle p-1">
                    {(['24h', '7d', '30d'] as const).map((r) => (
                      <button
                        key={r}
                        onClick={() => setTimeRange(r)}
                        className={`rounded-full px-3 py-1 text-xs font-medium transition-all cursor-pointer ${
                          timeRange === r
                            ? 'pill-active-cinema'
                            : 'text-ink-secondary hover:text-ink-strong'
                        }`}
                      >
                        {r === '24h' ? '24小时' : r === '7d' ? '近7天' : '近30天'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="relative w-full">
                  <svg viewBox="0 0 600 220" className="w-full h-56 overflow-visible">
                    <defs>
                      <linearGradient id="adminChartFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--accent-mist)" stopOpacity="0.34" />
                        <stop offset="100%" stopColor="var(--accent-mist)" stopOpacity="0" />
                      </linearGradient>
                    </defs>

                    <path d={areaPath} fill="url(#adminChartFill)" />
                    <path
                      d={linePath}
                      fill="none"
                      stroke="var(--accent-mist)"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />

                    {chartPoints.map((pt, i) => {
                      const active = hoveredIdx === i;
                      return (
                        <g
                          key={i}
                          onMouseEnter={() => setHoveredIdx(i)}
                          onMouseLeave={() => setHoveredIdx(null)}
                          className="cursor-pointer"
                        >
                          <circle cx={pt.x} cy={pt.y} r="16" fill="transparent" />
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r={active ? 6 : 3.5}
                            fill="var(--bg-surface)"
                            stroke="var(--accent-mist)"
                            strokeWidth={active ? 3 : 2}
                          />
                          <text
                            x={pt.x}
                            y={212}
                            textAnchor="middle"
                            fontSize="11"
                            fill="var(--ink-muted)"
                          >
                            {points.length <= 10 || i % Math.ceil(points.length / 10) === 0 ? pt.label : ''}
                          </text>
                        </g>
                      );
                    })}
                  </svg>

                  {hoveredIdx !== null && chartPoints[hoveredIdx] && (
                    <div className="pointer-events-none absolute top-2 right-2 rounded-2xl bg-elevated px-3.5 py-2 shadow-card text-xs">
                      <div className="font-semibold text-ink-strong">
                        {chartPoints[hoveredIdx].label}
                      </div>
                      <div className="mt-0.5 text-ink-secondary tabular-nums">
                        播放 {chartPoints[hoveredIdx].views.toLocaleString()} · {DEMO_MODE ? '并发' : '观看用户'}{' '}
                        {chartPoints[hoveredIdx].concurrent}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Top Dramas Share */}
              <div className="rounded-[28px] bg-surface p-6 shadow-cinema flex flex-col justify-between">
                <div>
                  <h2 className="text-base font-semibold text-ink-strong mb-1">
                    当前热门点播 Top 5
                  </h2>
                  <p className="text-xs text-ink-muted mb-5">{DEMO_MODE ? '按近 24 小时完整观影热度排行' : '按近 24 小时本站播放次数排行'}</p>

                  <div className="flex flex-col gap-4">
                    {topShows.length === 0 && <p className="text-xs text-ink-muted">暂无点播记录</p>}
                    {topShows.map((d, idx) => {
                      const pct = Math.round((d.plays / Math.max(1, topShows[0].plays)) * 100);
                      return (
                        <div key={d.id}>
                          <div className="flex items-center justify-between text-xs mb-1.5">
                            <span className="text-ink font-medium truncate pr-2">
                              {idx + 1}. {d.name}
                            </span>
                            <span className="text-ink-muted tabular-nums shrink-0">{d.display}</span>
                          </div>
                          <div
                            className="h-2 w-full rounded-full overflow-hidden"
                            style={{ background: 'var(--bg-track)' }}
                          >
                            <div
                              className="h-full rounded-full bg-[var(--accent-mist)]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Real-time Activity Stream */}
            <div className="rounded-[28px] bg-surface p-6 shadow-cinema">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-accent-mist" />
                  <h2 className="text-base font-semibold text-ink-strong">实时访问与安全动态</h2>
                </div>
                <span className="text-[11px] text-ink-muted">最近 {logs.length} 条记录</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {logs.slice(0, 8).map((log) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between gap-3 rounded-2xl bg-subtle px-4 py-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs">
                        <span
                          className={`h-2 w-2 rounded-full shrink-0 ${
                            log.type === 'block'
                              ? 'bg-[#D96B77]'
                              : log.type === 'register'
                                ? 'bg-emerald-400'
                                : 'bg-[var(--accent-mist)]'
                          }`}
                        />
                        <span className="font-medium text-ink-strong">{log.actor}</span>
                        <span className="text-[11px] text-ink-muted tabular-nums">{log.ip}</span>
                      </div>
                      <p className="mt-1 text-xs text-ink-secondary truncate">{log.detail}</p>
                    </div>
                    <span className="text-[11px] text-ink-muted shrink-0">{dateLabel(log.time)}</span>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}

        {/* SECTION 2: USER MANAGEMENT */}
        {section === 'users' && (
          <motion.div
            key="sec-users"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col gap-5"
          >
            <fieldset disabled={DEMO_MODE || busy} className="min-w-0 contents">
            {/* Search & Filters */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] bg-surface p-4 shadow-card">
              <div className="flex items-center gap-2.5 rounded-full bg-subtle px-4 py-2 w-full sm:w-80">
                <Search className="h-4 w-4 text-ink-muted" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="搜索用户名、昵称、邮箱或 IP..."
                  className="w-full bg-transparent text-xs text-ink placeholder:text-ink-muted focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-1.5 rounded-full bg-subtle p-1">
                {(
                  [
                    { id: 'all', label: '全部用户' },
                    { id: 'active', label: '正常' },
                    { id: 'banned', label: '已封禁' },
                  ] as const
                ).map((st) => (
                  <button
                    key={st.id}
                    onClick={() => setUserStatusFilter(st.id)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-medium cursor-pointer transition-all ${
                      userStatusFilter === st.id
                        ? 'pill-active-cinema'
                        : 'text-ink-secondary hover:text-ink-strong'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Spaced Floating Tonal User Rows (Zero table borders) */}
            <div className="flex flex-col gap-3">
              {filteredUsers.map((u) => (
                <div
                  key={u.id}
                  className="rounded-[24px] bg-surface hover-bg-surface p-4 md:p-5 shadow-card flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-colors"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-elevated font-semibold text-sm text-ink-strong">
                      {u.nickname.slice(0, 1)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-ink-strong">{u.nickname}</span>
                        <span className="text-xs text-ink-muted">@{u.username}</span>
                        <button
                          disabled={u.role === 'admin'}
                          onClick={() => {
                            void run(onCycleUserRole(u.id));
                          }}
                          title={u.role === 'admin' ? '管理员角色由服务器配置' : '在普通成员和 VIP 间切换'}
                          className="rounded-full bg-chip px-2.5 py-0.5 text-[10px] font-medium text-accent-mist hover:opacity-80 cursor-pointer"
                        >
                          {u.role === 'vip' ? 'VIP 观影官' : u.role === 'admin' ? '管理员' : '普通成员'}
                        </button>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-medium ${
                            u.status === 'active'
                              ? 'bg-emerald-500/15 text-emerald-500'
                              : 'bg-[#D96B77]/18 text-[#D96B77]'
                          }`}
                        >
                          {u.status === 'active' ? '正常' : '已封禁'}
                        </span>
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-ink-secondary">
                        <span>{u.email}</span>
                        <span className="tabular-nums">IP：{u.ip || '—'}{u.location && `（${u.location}）`}</span>
                        <span>已刷 {u.watchedEpisodes} 集</span>
                        {u.inviteCodeUsed && <span>邀请码：{u.inviteCodeUsed}</span>}
                        <span className="text-ink-muted">最近活跃：{dateLabel(u.lastActive)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      disabled={u.role === 'admin'}
                      onClick={() => {
                        void run(onToggleUserStatus(u.id));
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                        u.status === 'active'
                          ? 'bg-[#D96B77]/14 text-[#D96B77] hover:bg-[#D96B77]/22'
                          : 'bg-emerald-500/14 text-emerald-500 hover:bg-emerald-500/22'
                      }`}
                    >
                      {u.status === 'active' ? (
                        <>
                          <Ban className="h-3.5 w-3.5" />
                          <span>封禁账号</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>解封账号</span>
                        </>
                      )}
                    </button>

                    <button
                      disabled={!u.ip || u.ip === visitorIp || u.role === 'admin'}
                      onClick={() => {
                        if (u.ip && window.confirm(`将 ${u.ip} 加入拦截名单？同一地址的其他用户也会受影响。`)) {
                          void run(onAddIpRule(u.ip, 'block', `关联封禁用户 @${u.username}`, '永久封禁'));
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full bg-subtle hover-bg-subtle px-3.5 py-1.5 text-xs text-ink-secondary hover:text-ink-strong transition-colors cursor-pointer"
                    >
                      <Globe className="h-3.5 w-3.5" />
                      <span>拉黑 IP</span>
                    </button>

                    <button
                      disabled={u.role === 'admin'}
                      onClick={() => {
                        if (window.confirm(`删除用户 ${u.nickname}？此操作不可撤销。`)) void run(onDeleteUser(u.id));
                      }}
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-subtle text-ink-muted hover:text-[#D96B77] transition-colors cursor-pointer"
                      title="删除用户"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            </fieldset>
          </motion.div>
        )}

        {/* SECTION 3: INVITE CODE SYSTEM */}
        {section === 'invites' && (
          <motion.div
            key="sec-invites"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col gap-5"
          >
            <fieldset disabled={DEMO_MODE || busy} className="min-w-0 contents">
            {/* Master Invite-Only Switch Card */}
            <div className="rounded-[28px] bg-surface p-6 shadow-cinema flex flex-col md:flex-row md:items-center justify-between gap-5">
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-chip text-accent-mist">
                  <KeyRound className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2.5">
                    <h2 className="text-base font-semibold text-ink-strong">
                      强制邀请码注册开关
                    </h2>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                        security.inviteOnly
                          ? 'bg-emerald-500/15 text-emerald-500'
                          : 'bg-subtle text-ink-muted'
                      }`}
                    >
                      {security.inviteOnly ? '已开启 · 前台生效中' : '已关闭 · 开放自由注册'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-ink-secondary max-w-xl">
                    MiniReel 固定使用邀请制。新成员需填写有效的一次性邀请码。
                  </p>
                </div>
              </div>

              <span className="rounded-full bg-chip px-3 py-1 text-xs text-accent-mist">固定开启</span>
            </div>

            {/* Batch Generator Card */}
            <div className="rounded-[28px] bg-surface p-6 shadow-card">
              <div className="flex items-center gap-2 mb-4">
                <Sparkles className="h-4 w-4 text-accent-mist" />
                <h3 className="text-sm font-semibold text-ink-strong">快速批量生成邀请码</h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <div className="rounded-2xl bg-subtle px-3.5 py-2.5">
                  <div className="text-[10px] text-ink-muted mb-1">生成数量</div>
                  <div className="flex items-center gap-1.5">
                    {[1, 3, 5, 10].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setGenCount(n)}
                        className={`rounded-lg px-2.5 py-1 text-xs font-medium cursor-pointer transition-all ${
                          genCount === n
                            ? 'btn-primary-cinema'
                            : 'text-ink-secondary hover:text-ink-strong'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl bg-subtle px-3.5 py-2.5">
                  <div className="text-[10px] text-ink-muted mb-1">编码前缀</div>
                  <input
                    type="text"
                    maxLength={6}
                    value={genPrefix}
                    onChange={(e) => setGenPrefix(e.target.value.toUpperCase())}
                    className="w-full bg-transparent text-sm font-medium text-ink uppercase focus:outline-none"
                  />
                </div>

                <div className="rounded-2xl bg-subtle px-3.5 py-2.5">
                  <div className="text-[10px] text-ink-muted mb-1">有效时长</div>
                  <select
                    value={genExpire}
                    onChange={(e) => setGenExpire(e.target.value)}
                    className="w-full bg-transparent text-sm text-ink focus:outline-none cursor-pointer"
                  >
                    <option value="7 天内有效" className="bg-[#181B24] text-white">7 天内有效</option>
                    <option value="30 天内有效" className="bg-[#181B24] text-white">30 天内有效</option>
                    <option value="永久有效" className="bg-[#181B24] text-white">永久有效</option>
                  </select>
                </div>

                <div className="rounded-2xl bg-subtle px-3.5 py-2.5">
                  <div className="text-[10px] text-ink-muted mb-1">发放备注</div>
                  <input
                    type="text"
                    value={genNote}
                    onChange={(e) => setGenNote(e.target.value)}
                    placeholder="如：好友专属"
                    className="w-full bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    void run(onGenerateInviteCodes(genCount, genPrefix, genExpire, genNote));
                  }}
                  className="btn-primary-cinema flex items-center justify-center gap-2 rounded-2xl px-5 py-3 text-sm font-semibold cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  <span>立即生成</span>
                </button>
              </div>
            </div>

            {/* Code Inventory List */}
            <div className="rounded-[28px] bg-surface p-6 shadow-card">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                <div className="flex items-center gap-1.5 rounded-full bg-subtle p-1">
                  {(
                    [
                      { id: 'all', label: `全部 (${inviteCodes.length})` },
                      { id: 'unused', label: `可用 (${unusedCodeCount})` },
                      { id: 'used', label: '已使用' },
                      { id: 'disabled', label: '已停用' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setCodeFilter(tab.id)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-medium cursor-pointer transition-all ${
                        codeFilter === tab.id
                          ? 'pill-active-cinema'
                          : 'text-ink-secondary hover:text-ink-strong'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {unusedCodeCount > 0 && (
                  <button
                    onClick={() => {
                      const allUnused = inviteCodes
                        .filter((c) => c.status === 'unused')
                        .map((c) => c.code)
                        .join('\n');
                      copyText(allUnused, 'all-unused');
                    }}
                    className="rounded-full bg-subtle hover-bg-subtle px-3.5 py-1.5 text-xs text-ink-secondary hover:text-ink-strong transition-colors cursor-pointer"
                  >
                    复制全部可用码
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredCodes.map((ic) => (
                  <div
                    key={ic.id}
                    className="flex items-center justify-between gap-3 rounded-2xl bg-subtle p-4"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2.5">
                        <code className="text-sm font-semibold tracking-wider text-ink-strong">
                          {ic.code}
                        </code>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                            ic.status === 'unused'
                              ? 'bg-emerald-500/15 text-emerald-500'
                              : ic.status === 'used'
                                ? 'bg-chip text-ink-secondary'
                                : 'bg-[#D96B77]/15 text-[#D96B77]'
                          }`}
                        >
                          {ic.status === 'unused' ? '可使用' : ic.status === 'used' ? '已核销' : '已停用'}
                        </span>
                      </div>
                      <div className="mt-1.5 text-[11px] text-ink-muted flex flex-wrap gap-x-3 gap-y-0.5">
                        <span>{ic.note}</span>
                        <span>有效期：{dateLabel(ic.expiresAt, '永久有效')}</span>
                        {ic.usedBy && <span className="text-ink-secondary">使用者：@{ic.usedBy}</span>}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {ic.status === 'unused' && (
                        <button
                          onClick={() => copyText(ic.code, ic.id)}
                          className="flex h-8 w-8 items-center justify-center rounded-xl bg-surface text-ink-secondary hover:text-ink-strong shadow-card cursor-pointer"
                          title="复制邀请码"
                        >
                          {copiedId === ic.id ? (
                            <Check className="h-3.5 w-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                      )}
                      {ic.status !== 'used' && (
                        <button
                          onClick={() => {
                            void run(onToggleInviteCodeStatus(ic.id));
                          }}
                          className="rounded-xl bg-surface px-2.5 py-1.5 text-[11px] text-ink-secondary hover:text-ink-strong shadow-card cursor-pointer"
                        >
                          {ic.status === 'unused' ? '停用' : '启用'}
                        </button>
                      )}
                      <button
                        onClick={() => { if (window.confirm('删除这枚邀请码？')) void run(onDeleteInviteCode(ic.id)); }}
                        className="flex h-8 w-8 items-center justify-center rounded-xl text-ink-muted hover:text-[#D96B77] cursor-pointer"
                        title="删除"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            </fieldset>
          </motion.div>
        )}

        {/* SECTION 4: IP RESTRICTION & SECURITY */}
        {section === 'security' && (
          <motion.div
            key="sec-security"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col gap-5"
          >
            <fieldset disabled={DEMO_MODE || busy} className="min-w-0 contents">
            {/* Global Rate Limit & Whitelist Policy */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-[26px] bg-surface p-5 shadow-card flex flex-col justify-between gap-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-sm font-semibold text-ink-strong">API 请求限流</h3>
                    <p className="mt-1 text-xs text-ink-muted">
                      限制单个来源访问本站 API 的频率，不影响浏览器直接向片源播放
                    </p>
                  </div>
                  <button
                    onClick={() =>
                      void run(onUpdateSecurity({ rateLimitEnabled: !security.rateLimitEnabled }))
                    }
                    style={{
                      background: security.rateLimitEnabled
                        ? 'var(--accent-switch)'
                        : 'var(--bg-track)',
                    }}
                    className="relative h-7 w-12 shrink-0 rounded-full transition-colors cursor-pointer"
                  >
                    <span
                      style={{ background: 'var(--accent-knob)' }}
                      className={`absolute top-1 h-5 w-5 rounded-full shadow-sm transition-transform ${
                        security.rateLimitEnabled ? 'left-6' : 'left-1'
                      }`}
                    />
                  </button>
                </div>

                <div className="rounded-2xl bg-subtle p-3.5">
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="text-ink-secondary">单 IP 每分钟最大请求</span>
                    <span className="font-semibold text-ink-strong tabular-nums">
                      {maxReqDraft} req/min
                    </span>
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={Math.max(500, security.maxReqPerMin)}
                    step={1}
                    value={maxReqDraft}
                    aria-label="单 IP 每分钟最大 API 请求"
                    onChange={(e) => setMaxReqDraft(Number(e.target.value))}
                    className="w-full accent-[var(--accent-mist)] cursor-pointer"
                  />
                  {maxReqDraft !== security.maxReqPerMin && <button type="button" className="text-[11px] text-accent-mist hover:underline" onClick={() => void run(onUpdateSecurity({maxReqPerMin: maxReqDraft}))}>保存请求频率</button>}

                </div>
              </div>

              <div className="rounded-[26px] bg-surface p-5 shadow-card flex flex-col justify-between gap-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-sm font-semibold text-ink-strong">严格白名单访问模式</h3>
                    <p className="mt-1 text-xs text-ink-muted">
                      开启后仅允许白名单内的 IP 访问站点，适合极致私有部署
                    </p>
                  </div>
                  <button
                    onClick={() =>
                      void run(onUpdateSecurity({ whitelistOnly: !security.whitelistOnly }))
                    }
                    style={{
                      background: security.whitelistOnly
                        ? 'var(--accent-switch)'
                        : 'var(--bg-track)',
                    }}
                    className="relative h-7 w-12 shrink-0 rounded-full transition-colors cursor-pointer"
                  >
                    <span
                      style={{ background: 'var(--accent-knob)' }}
                      className={`absolute top-1 h-5 w-5 rounded-full shadow-sm transition-transform ${
                        security.whitelistOnly ? 'left-6' : 'left-1'
                      }`}
                    />
                  </button>
                </div>

                <div className="rounded-2xl bg-subtle p-3.5">
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="text-ink-secondary">单 IP 最大并发 API 请求</span>
                    <span className="font-semibold text-ink-strong tabular-nums">
                      {maxConcurrentDraft} 个并发
                    </span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={64}
                    step={1}
                    value={maxConcurrentDraft}
                    aria-label="单 IP 最大并发 API 请求"
                    onChange={(e) => setMaxConcurrentDraft(Number(e.target.value))}
                    className="w-full accent-[var(--accent-mist)] cursor-pointer"
                  />
                  {maxConcurrentDraft !== security.maxConcurrentPerIp && <button type="button" className="text-[11px] text-accent-mist hover:underline" onClick={() => void run(onUpdateSecurity({maxConcurrentPerIp: maxConcurrentDraft}))}>保存并发限制</button>}

                </div>
              </div>
            </div>

            {/* Add IP Rule Form */}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newIp.trim()) return;
                if (await run(onAddIpRule(newIp, newIpMode, newIpReason, newIpExpire))) {
                  setNewIp('');
                  setNewIpReason('');
                }
              }}
              className="rounded-[28px] bg-surface p-6 shadow-card"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <h3 className="text-sm font-semibold text-ink-strong">新增 IP 限制规则</h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <input
                  type="text"
                  required
                  value={newIp}
                  onChange={(e) => setNewIp(e.target.value)}
                  placeholder="IPv4 或 IPv6，如 203.0.113.8"
                  className="rounded-2xl bg-subtle px-4 py-3 text-xs text-ink placeholder:text-ink-muted focus:outline-none"
                />

                <select
                  value={newIpMode}
                  onChange={(e) => setNewIpMode(e.target.value as IpRule['mode'])}
                  className="rounded-2xl bg-subtle px-4 py-3 text-xs text-ink focus:outline-none cursor-pointer"
                >
                  <option value="block" className="bg-[#181B24] text-white">黑名单封禁</option>
                  <option value="ratelimit" className="bg-[#181B24] text-white">限速观察</option>
                  <option value="allow" className="bg-[#181B24] text-white">白名单放行</option>
                </select>

                <input
                  type="text"
                  value={newIpReason}
                  onChange={(e) => setNewIpReason(e.target.value)}
                  placeholder="原因备注（选填）"
                  className="rounded-2xl bg-subtle px-4 py-3 text-xs text-ink placeholder:text-ink-muted focus:outline-none"
                />

                <select
                  value={newIpExpire}
                  onChange={(e) => setNewIpExpire(e.target.value)}
                  className="rounded-2xl bg-subtle px-4 py-3 text-xs text-ink focus:outline-none cursor-pointer"
                >
                  <option value="24 小时" className="bg-[#181B24] text-white">24 小时</option>
                  <option value="7 天" className="bg-[#181B24] text-white">7 天</option>
                  <option value="永久生效" className="bg-[#181B24] text-white">永久生效</option>
                </select>

                <button
                  type="submit"
                  className="btn-primary-cinema flex items-center justify-center gap-1.5 rounded-2xl px-4 py-3 text-xs font-semibold cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  <span>应用规则</span>
                </button>
              </div>
            </form>

            {/* IP Rules List */}
            <div className="flex flex-col gap-3">
              {ipRules.map((rule) => (
                <div
                  key={rule.id}
                  className="rounded-[24px] bg-surface hover-bg-surface p-4 md:p-5 shadow-card flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <code className="text-sm font-semibold text-ink-strong tabular-nums">
                        {rule.ip}
                      </code>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-medium ${
                          rule.mode === 'block'
                            ? 'bg-[#D96B77]/16 text-[#D96B77]'
                            : rule.mode === 'allow'
                              ? 'bg-emerald-500/15 text-emerald-500'
                              : 'bg-chip text-accent-mist'
                        }`}
                      >
                        {rule.mode === 'block'
                          ? '黑名单封禁'
                          : rule.mode === 'allow'
                            ? '白名单放行'
                            : '限速观察'}
                      </span>
                      {!rule.active && (
                        <span className="rounded-full bg-subtle px-2 py-0.5 text-[10px] text-ink-muted">
                          已暂停
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 text-xs text-ink-secondary">{rule.reason}</p>
                    <div className="mt-1 text-[11px] text-ink-muted flex flex-wrap gap-x-4">
                      <span>命中 {rule.hits.toLocaleString()} 次</span>
                      <span>创建于 {dateLabel(rule.createdAt)}</span>
                      <span>到期：{dateLabel(rule.expiresAt, '永久有效')}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => {
                        void run(onToggleIpRule(rule.id));
                      }}
                      className="rounded-full bg-subtle hover-bg-subtle px-3.5 py-1.5 text-xs font-medium text-ink-secondary hover:text-ink-strong transition-colors cursor-pointer"
                    >
                      {rule.active ? '暂停' : '启用'}
                    </button>
                    <button
                      onClick={() => {
                        void run(onDeleteIpRule(rule.id));
                      }}
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-subtle text-ink-muted hover:text-[#D96B77] transition-colors cursor-pointer"
                      title="移除规则"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            </fieldset>
          </motion.div>
        )}
      </main>
    </div>
  );
};
