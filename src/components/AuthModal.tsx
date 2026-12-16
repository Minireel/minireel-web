import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Lock, User, Mail, KeyRound, ShieldCheck, ArrowRight, Sparkles } from 'lucide-react';
import { MiniReelLogo } from './MiniReelLogo';

interface AuthModalProps {
  open: boolean;
  initialMode?: 'login' | 'register';
  theme: 'dark' | 'light';
  inviteOnly: boolean;
  required?: boolean;
  serviceError?: string | null;
  onClose: () => void;
  onLogin: (account: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  onRegister: (payload: {
    username: string;
    nickname: string;
    email: string;
    password: string;
    inviteCode?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onSuccess: (msg: string) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  initialMode = 'login',
  theme,
  inviteOnly,
  required = false,
  serviceError,
  onClose,
  onLogin,
  onRegister,
  onSuccess,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [account, setAccount] = useState('');
  const [nickname, setNickname] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setError(null);
      setSubmitting(false);
      setPassword('');
    }
  }, [open, initialMode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = mode === 'login'
        ? await onLogin(account, password)
        : await onRegister({ username: account, nickname, email, password, inviteCode });
      if (!res.ok) {
        setError(res.error ?? (mode === 'login' ? '登录失败' : '注册失败'));
        return;
      }
      setPassword('');
      onSuccess(mode === 'login' ? '欢迎回到私人放映厅' : '注册成功，已自动进入放映厅');
      if (!required) onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={required ? undefined : onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-md p-4"
        >
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            role="dialog"
            aria-label="私人放映厅身份验证"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="glass-panel relative w-full max-w-[420px] rounded-[30px] p-7 md:p-8 overflow-hidden"
          >
            {/* Close button */}
            {!required && <button
              onClick={onClose}
              aria-label="关闭"
              className="absolute top-5 right-5 flex h-8 w-8 items-center justify-center rounded-full bg-subtle hover-bg-subtle text-ink-secondary hover:text-ink-strong transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>}

            {/* Brand Header */}
            <div className="mb-6 flex flex-col items-start">
              <MiniReelLogo height={26} theme={theme} />
              <p className="mt-2.5 text-xs text-ink-secondary">
                {mode === 'login'
                  ? '登录后同步追剧进度、片单收藏与观影偏好'
                  : inviteOnly
                    ? '当前放映厅采用邀请制注册，请凭有效邀请码加入'
                    : '创建一个私人放映账号，即刻开启无扰刷剧'}
              </p>
            </div>

            {/* Smooth Sliding Mode Switcher */}
            <div className="mb-6 flex items-center gap-1 rounded-full bg-subtle p-1">
              {(
                [
                  { id: 'login', label: '登录账号' },
                  { id: 'register', label: '注册新账号' },
                ] as const
              ).map((tab) => {
                const active = mode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      if (submitting) return;
                      setMode(tab.id);
                      setPassword('');
                      setError(null);
                    }}
                    className={`relative flex-1 rounded-full py-2 text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'text-[var(--pill-active-ink)]'
                        : 'text-ink-secondary hover:text-ink-strong'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="authModalModePill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-full pill-active-cinema"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
              <div className="flex items-center gap-3 rounded-2xl bg-subtle px-4 py-3 focus-within:bg-elevated transition-colors">
                <User className="h-4 w-4 text-ink-muted shrink-0" />
                <input
                  type="text"
                  required
                  autoComplete="username"
                  aria-label="用户名或邮箱"
                  value={account}
                  onChange={(e) => setAccount(e.target.value)}
                  placeholder={mode === 'login' ? '用户名或邮箱' : '设置用户名（英文或数字）'}
                  className="w-full bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none"
                />
              </div>

              {mode === 'register' && (
                <>
                  <div className="flex items-center gap-3 rounded-2xl bg-subtle px-4 py-3 focus-within:bg-elevated transition-colors">
                    <Sparkles className="h-4 w-4 text-ink-muted shrink-0" />
                    <input
                      type="text"
                      value={nickname}
                      onChange={(e) => setNickname(e.target.value)}
                      placeholder="昵称（选填）"
                      className="w-full bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center gap-3 rounded-2xl bg-subtle px-4 py-3 focus-within:bg-elevated transition-colors">
                    <Mail className="h-4 w-4 text-ink-muted shrink-0" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="邮箱地址（选填）"
                      className="w-full bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none"
                    />
                  </div>
                </>
              )}

              <div className="flex items-center gap-3 rounded-2xl bg-subtle px-4 py-3 focus-within:bg-elevated transition-colors">
                <Lock className="h-4 w-4 text-ink-muted shrink-0" />
                <input
                  type="password"
                  required
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  minLength={mode === 'register' ? 12 : undefined}
                  aria-label="密码"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'login' ? '输入密码' : '设置密码（至少 12 位）'}
                  className="w-full bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none"
                />
              </div>

              {/* Dynamic Invite Code Field (Controlled Live by /admin) */}
              {mode === 'register' && inviteOnly && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex flex-col gap-1.5"
                >
                  <div className="flex items-center gap-3 rounded-2xl bg-chip px-4 py-3 focus-within:bg-elevated transition-colors">
                    <KeyRound className="h-4 w-4 text-accent-mist shrink-0" />
                    <input
                      type="text"
                      required
                      value={inviteCode}
                      onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                      placeholder="必填 · 请输入邀请码"
                      className="w-full bg-transparent text-sm uppercase tracking-wider text-ink placeholder:normal-case placeholder:tracking-normal placeholder:text-ink-muted focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-1.5 px-1 text-[11px] text-accent-mist">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                    <span>邀请码由站点管理员发放</span>
                  </div>
                </motion.div>
              )}

              {/* Error feedback */}
              <AnimatePresence>
                {(error || serviceError) && (
                  <motion.div
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    role="alert"
                    className="rounded-2xl bg-[#D96B77]/15 px-3.5 py-2.5 text-xs text-[#D96B77]"
                  >
                    {error || serviceError}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Submit CTA */}
              <button
                type="submit"
                disabled={submitting}
                className="btn-primary-cinema mt-2 flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm font-semibold active:scale-[0.98] disabled:opacity-60 cursor-pointer"
              >
                {submitting ? (
                  <span className="h-4 w-4 rounded-full border-2 border-current border-t-transparent animate-spin" />
                ) : (
                  <>
                    <span>{mode === 'login' ? '进入放映厅' : '完成注册并进入'}</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>

            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
