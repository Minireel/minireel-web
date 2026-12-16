import { useState, useEffect, useCallback, useRef } from 'react';
import { api, ApiError, apiErrorMessage, DEMO_MODE } from '../api/http';
import { DEMO_PLATFORM } from '../data/demoPlatform';

export interface PlatformUser {
  id: string;
  username: string;
  nickname: string;
  email: string;
  role: 'user' | 'vip' | 'admin';
  status: 'active' | 'banned';
  ip?: string;
  location?: string;
  joinedAt: string;
  lastActive: string;
  watchedEpisodes: number;
  inviteCodeUsed?: string;
}

export interface InviteCode {
  id: string;
  code: string;
  status: 'unused' | 'used' | 'disabled';
  createdAt: string;
  expiresAt: string;
  note: string;
  usedBy?: string;
  usedAt?: string;
}

export interface IpRule {
  id: string;
  ip: string;
  mode: 'block' | 'ratelimit' | 'allow';
  reason: string;
  hits: number;
  createdAt: string;
  expiresAt: string;
  active: boolean;
}

export interface SecurityConfig {
  inviteOnly: boolean;
  rateLimitEnabled: boolean;
  maxReqPerMin: number;
  maxConcurrentPerIp: number;
  whitelistOnly: boolean;
}

export interface ActivityLog {
  id: string;
  type: 'watch' | 'register' | 'login' | 'block' | 'admin';
  actor: string;
  ip: string;
  detail: string;
  time: string;
}

export type TrafficRange = '24' | '168' | '720';
export interface MetricPoint { time: string; plays: number; viewers: number }
export interface AdminMetrics {
  activeViewers: number;
  registeredUsers: number;
  bannedUsers: number;
  playsToday: number;
  blockedRequests: number;
  watchTrend?: Partial<Record<TrafficRange, MetricPoint[]>>;
  topShows?: {dramaId: string; title?: string; plays?: number; count?: number}[];
}

export interface AdminSnapshot {
  users: PlatformUser[];
  inviteCodes: InviteCode[];
  ipRules: IpRule[];
  security: SecurityConfig;
  logs: ActivityLog[];
  metrics: AdminMetrics | null;
  visitorIp?: string;
}

interface PublicSnapshot {
  currentUser: PlatformUser | null;
  security: Pick<SecurityConfig, 'inviteOnly'>;
  isCurrentIpBlocked: boolean;
}

interface AuthResult {ok: boolean; error?: string; user?: PlatformUser }
interface Registration {username: string; nickname: string; email: string; password: string; inviteCode?: string}

const DEFAULT_SECURITY: SecurityConfig = {
  inviteOnly: true, rateLimitEnabled: true, maxReqPerMin: 120,
  maxConcurrentPerIp: 4, whitelistOnly: false,
};
const EMPTY_ADMIN: AdminSnapshot = {
  users: [], inviteCodes: [], ipRules: [], security: DEFAULT_SECURITY, logs: [], metrics: null,
};
const EMPTY_PUBLIC: PublicSnapshot = {
  currentUser: null, security: DEFAULT_SECURITY, isCurrentIpBlocked: false,
};

const dayCount = (display: string) =>
  display.startsWith('24 小时') ? 1 : Number.parseInt(display, 10) || null;

export function usePlatformStore(wantsAdmin: boolean) {
  const [platform, setPlatform] = useState<PublicSnapshot>(EMPTY_PUBLIC);
  const [admin, setAdmin] = useState<AdminSnapshot>(EMPTY_ADMIN);
  const [loading, setLoading] = useState(!DEMO_MODE);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [adminError, setAdminError] = useState<string | null>(null);
  const [adminReady, setAdminReady] = useState(DEMO_MODE);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  // An old session refresh must never bring back a user after login/logout.
  const sessionVersion = useRef(0);

  const refreshPlatform = useCallback(async () => {
    if (DEMO_MODE) return;
    const version = sessionVersion.current;
    try {
      const next = await api<PublicSnapshot>('/platform');
      if (version !== sessionVersion.current) return;
      setPlatform(next);
      setConnectionError(null);
    } catch (error) {
      if (version !== sessionVersion.current) return;
      const blocked = error instanceof ApiError && error.status === 403;
      setPlatform((prev) => ({
        ...prev,
        currentUser: null,
        isCurrentIpBlocked: blocked,
      }));
      setConnectionError(blocked ? null : apiErrorMessage(error));
    } finally {
      if (version === sessionVersion.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshPlatform();
    const refreshVisible = () => {
      if (document.visibilityState === 'visible') void refreshPlatform();
    };
    window.addEventListener('focus', refreshVisible);
    return () => window.removeEventListener('focus', refreshVisible);
  }, [refreshPlatform]);

  const refreshAdmin = useCallback(async () => {
    const version = sessionVersion.current;
    try {
      const next = await api<AdminSnapshot>('/admin');
      if (version !== sessionVersion.current) return;
      setAdmin(next);
      setAdminError(null);
      setAdminReady(true);
    } catch (error) {
      if (version !== sessionVersion.current) return;
      setAdmin(EMPTY_ADMIN);
      setAdminReady(false);
      setAdminError(apiErrorMessage(error));
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
        await refreshPlatform();
      }
    }
  }, [refreshPlatform]);

  const currentUser = platform.currentUser;
  const adminCapable = wantsAdmin && currentUser?.role === 'admin' && !DEMO_MODE;
  useEffect(() => {
    if (!adminCapable) {
      setAdmin(EMPTY_ADMIN);
      setAdminReady(DEMO_MODE);
      setAdminError(null);
      return;
    }
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible' && !busyRef.current) void refreshAdmin();
    }, 15000);
    if (!busyRef.current) void refreshAdmin();
    return () => window.clearInterval(timer);
  }, [adminCapable, currentUser?.id, refreshAdmin]);

  const authenticate = useCallback(async (kind: 'login' | 'register', payload: object): Promise<AuthResult> => {
    if (DEMO_MODE) return {ok: false, error: '这是设计预览，不接收真实账号或密码。'};
    sessionVersion.current += 1;
    try {
      const {user} = await api<{user: PlatformUser}>('/auth/' + kind, {method: 'POST', body: payload});
      if (!user) throw new ApiError(502, '服务器未返回登录会话');
      sessionVersion.current += 1;
      setPlatform((prev) => ({...prev, currentUser: user}));
      setConnectionError(null);
      setLoading(false);
      return {ok: true, user};
    } catch (error) {
      sessionVersion.current += 1;
      setLoading(false);
      return {ok: false, error: apiErrorMessage(error)};
    }
  }, []);

  const login = useCallback((account: string, password: string) =>
    authenticate('login', {account, password}), [authenticate]);
  const register = useCallback((payload: Registration) => authenticate('register', payload), [authenticate]);
  const logout = useCallback(async () => {
    if (DEMO_MODE) return;
    sessionVersion.current += 1;
    try {
      await api('/auth/logout', {method: 'POST', body: {}});
      sessionVersion.current += 1;
      setPlatform((prev) => ({...prev, currentUser: null}));
      setAdmin(EMPTY_ADMIN);
      setAdminReady(false);
    } catch (error) {
      throw new Error(apiErrorMessage(error));
    }
  }, []);

  const adminAction = useCallback(async (
    action: string, payload: object, success: (result: {inviteCodes?: InviteCode[]; created?: InviteCode[]}) => string,
  ): Promise<string> => {
    if (DEMO_MODE) throw new Error('设计预览为只读，不改动站点设置。');
    if (!adminReady || currentUser?.role !== 'admin') throw new Error('请先以管理员身份登录。');
    if (busyRef.current) throw new Error('上一项操作尚未完成。');
    busyRef.current = true;
    setBusy(true);
    try {
      const result = await api<{inviteCodes?: InviteCode[]; created?: InviteCode[]}>('/admin/action', {
        method: 'POST', body: {action, ...payload},
      });
      if (action === 'updateSecurity') await refreshPlatform();
      await refreshAdmin();
      return success(result);
    } catch (error) {
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) await refreshPlatform();
      throw new Error(apiErrorMessage(error));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, [adminReady, currentUser?.role, refreshAdmin, refreshPlatform]);

  return {
    ...(DEMO_MODE ? DEMO_PLATFORM : admin),
    currentUser,
    inviteOnly: DEMO_MODE ? true : platform.security.inviteOnly,
    isCurrentIpBlocked: platform.isCurrentIpBlocked,
    loading,
    connectionError,
    adminError,
    adminReady,
    busy,
    login, register, logout,
    refreshAdmin,
    toggleUserStatus: (userId: string) => adminAction('toggleUserStatus', {userId}, () => '账号状态已更新'),
    cycleUserRole: (userId: string) => adminAction('cycleUserRole', {userId}, () => '角色权限已更新'),
    deleteUser: (userId: string) => adminAction('deleteUser', {userId}, () => '用户已删除'),
    updateSecurity: (patch: Partial<SecurityConfig>) => adminAction('updateSecurity', {patch}, () => '安全策略已保存'),
    generateInviteCodes: (count: number, prefix: string, expiresAt: string, note: string) =>
      adminAction('generateInviteCodes', {count, prefix, validDays: dayCount(expiresAt), note},
        (r) => `已生成 ${(r.created ?? r.inviteCodes)?.length ?? count} 枚邀请码`),
    toggleInviteCodeStatus: (codeId: string) => adminAction('toggleInviteCodeStatus', {codeId}, () => '邀请码状态已更新'),
    deleteInviteCode: (codeId: string) => adminAction('deleteInviteCode', {codeId}, () => '邀请码已删除'),
    addIpRule: (ip: string, mode: IpRule['mode'], reason: string, expiresAt: string) =>
      adminAction('addIpRule', {ip, mode, reason, validDays: dayCount(expiresAt)}, () => 'IP 规则已添加'),
    toggleIpRule: (ruleId: string) => adminAction('toggleIpRule', {ruleId}, () => 'IP 规则状态已更新'),
    deleteIpRule: (ruleId: string) => adminAction('deleteIpRule', {ruleId}, () => 'IP 规则已删除'),
  };
}
