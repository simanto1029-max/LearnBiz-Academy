import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BRAND_LOGO_IMG } from '../data/defaults';
import { PREMIUM_EASE } from './MotionPrimitives';

export const AuthModal: React.FC = () => {
  const {
    authPromptOpen,
    setAuthPromptOpen,
    authError,
    clearAuthError,
    loginWithGoogle,
    loginWithEmail,
    registerWithEmail,
    sendForgotPasswordEmail,
  } = useApp();

  const [mode, setMode] = useState<'login' | 'register'>('register');
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [duplicateEmailDetected, setDuplicateEmailDetected] = useState(false);
  const [resetSentMsg, setResetSentMsg] = useState<string | null>(null);

  useEffect(() => {
    if (authPromptOpen) {
      setMode('register');
      clearAuthError();
      setLocalError(null);
      setDuplicateEmailDetected(false);
      setResetSentMsg(null);
    }
  }, [authPromptOpen, clearAuthError]);

  if (!authPromptOpen) return null;

  const activeError = localError || authError;

  const switchMode = (next: 'login' | 'register') => {
    setMode(next);
    setLocalError(null);
    setDuplicateEmailDetected(false);
    setResetSentMsg(null);
    clearAuthError();
  };

  const handleGoogleLogin = async () => {
    setLocalError(null);
    setResetSentMsg(null);
    setBusy(true);
    try {
      await loginWithGoogle();
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setResetSentMsg(null);
    clearAuthError();

    if (mode === 'register') {
      if (name.trim().length < 2) {
        setLocalError('অনুগ্রহ করে আপনার পূর্ণ নাম লিখুন।');
        return;
      }
      if (password.length < 8) {
        setLocalError('পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।');
        return;
      }
      if (password !== confirmPassword) {
        setLocalError('পাসওয়ার্ড দুটি মিলছে না।');
        return;
      }
    }

    setBusy(true);
    try {
      if (mode === 'login') {
        await loginWithEmail({ email, password });
      } else {
        await registerWithEmail({ name, email, password });
      }
      setPassword('');
      setConfirmPassword('');
      setDuplicateEmailDetected(false);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      const msg = err instanceof Error ? err.message : 'সমস্যা হয়েছে, আবার চেষ্টা করুন।';
      setDuplicateEmailDetected(code === 'auth/email-already-in-use' || msg.includes('আগেই'));
      setLocalError(msg);
    } finally {
      setBusy(false);
    }
  };

  const handleForgotPassword = async () => {
    setLocalError(null);
    setResetSentMsg(null);
    clearAuthError();
    if (!email.trim()) {
      setLocalError('পাসওয়ার্ড রিসেট লিংক পেতে উপরের বক্সে আপনার ইমেইল লিখুন।');
      return;
    }
    setBusy(true);
    try {
      await sendForgotPasswordEmail(email);
      setResetSentMsg(`${email.trim()}-এ পাসওয়ার্ড রিসেট লিংক পাঠানো হয়েছে।`);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'রিসেট ইমেইল পাঠানো যায়নি।');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18 }}
        className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs grid place-items-center p-4 overflow-y-auto"
        onClick={(e) => {
          if (e.target === e.currentTarget && !busy) setAuthPromptOpen(false);
        }}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 8 }}
          transition={{ duration: 0.24, ease: PREMIUM_EASE }}
          className="bg-[var(--card)] text-[var(--ink)] border border-[var(--line)] rounded-2xl p-6 sm:p-7 max-w-md w-full relative space-y-5 shadow-2xl my-auto"
        >
          <button
            type="button"
            onClick={() => !busy && setAuthPromptOpen(false)}
            aria-label="Close"
            className="lb-press absolute right-4 top-4 text-[var(--mute)] hover:text-[var(--ink)] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="text-center space-y-2">
            <div className="w-12 h-12 mx-auto rounded-2xl overflow-hidden bg-[#ff3b00] ring-1 ring-black/10 dark:ring-white/15 shadow-[0_10px_24px_-6px_rgba(255,59,0,0.5)]">
              <img
                src={BRAND_LOGO_IMG}
                alt="LearnBiz Academy"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <h3 className="text-xl sm:text-2xl font-bold">
              {mode === 'login' ? 'LearnBiz অ্যাকাউন্টে লগইন' : 'নতুন অ্যাকাউন্ট তৈরি করুন'}
            </h3>
            <p className="text-xs sm:text-sm text-[var(--mute)]">
              কোর্সে ভর্তি হতে এবং স্টুডেন্ট ড্যাশবোর্ড অ্যাক্সেস করতে সাইন ইন করুন।
            </p>
          </div>

          {/* Segmented Mode Switch: Login | Register */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[var(--bg)] border border-[var(--line)]">
            <button
              type="button"
              disabled={busy}
              onClick={() => switchMode('login')}
              className={`py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                mode === 'login'
                  ? 'bg-[var(--card)] text-[var(--red)] shadow-xs border border-[var(--line)]'
                  : 'text-[var(--mute)] hover:text-[var(--ink)]'
              }`}
            >
              লগইন (Login)
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => switchMode('register')}
              className={`py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                mode === 'register'
                  ? 'bg-[var(--card)] text-[var(--red)] shadow-xs border border-[var(--line)]'
                  : 'text-[var(--mute)] hover:text-[var(--ink)]'
              }`}
            >
              রেজিস্ট্রেশন (Register)
            </button>
          </div>

          {/* Google Sign-In Button */}
          <button
            type="button"
            disabled={busy}
            onClick={handleGoogleLogin}
            className="lb-press w-full py-2.5 px-4 rounded-xl bg-[var(--bg)] hover:border-[var(--red)] border border-[var(--line)] text-[var(--ink)] font-semibold text-sm flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M12 10.2v3.9h5.4c-.2 1.2-1.4 3.6-5.4 3.6-3.2 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.1 14.6 2 12 2 6.5 2 2 6.5 2 12s4.5 10 10 10c5.8 0 9.6-4.1 9.6-9.8 0-.7-.1-1.2-.2-2H12z"
              />
            </svg>
            <span>Continue with Google</span>
          </button>

          <div className="relative flex items-center justify-center">
            <div className="absolute inset-x-0 h-px bg-[var(--line)]" />
            <span className="relative bg-[var(--card)] px-3 text-[11px] font-medium text-[var(--mute)]">
              অথবা ইমেইল ও পাসওয়ার্ড দিয়ে
            </span>
          </div>

          {/* Email & Password Form */}
          <form onSubmit={handleEmailSubmit} className="space-y-3.5 text-left">
            {mode === 'register' && (
              <div className="space-y-1">
                <label htmlFor="auth-name" className="block text-xs font-semibold text-[var(--ink)]">
                  পূর্ণ নাম
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-[var(--mute)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="auth-name"
                    type="text"
                    required
                    maxLength={120}
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      setLocalError(null);
                    }}
                    placeholder="আপনার নাম লিখুন"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] focus:border-[var(--red)] outline-none text-sm text-[var(--ink)]"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1">
              <label htmlFor="auth-email" className="block text-xs font-semibold text-[var(--ink)]">
                ইমেইল অ্যাড্রেস
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[var(--mute)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setLocalError(null);
                    setDuplicateEmailDetected(false);
                    clearAuthError();
                  }}
                  placeholder="name@example.com"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] focus:border-[var(--red)] outline-none text-sm text-[var(--ink)]"
                />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label htmlFor="auth-password" className="block text-xs font-semibold text-[var(--ink)]">
                  পাসওয়ার্ড
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleForgotPassword}
                    className="text-[11px] font-semibold text-[var(--red)] hover:underline cursor-pointer"
                  >
                    পাসওয়ার্ড ভুলে গেছেন?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-[var(--mute)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="auth-password"
                  type={showPwd ? 'text' : 'password'}
                  required
                  minLength={mode === 'register' ? 8 : 1}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setLocalError(null);
                    clearAuthError();
                  }}
                  placeholder={mode === 'register' ? 'কমপক্ষে ৮ অক্ষর' : 'আপনার পাসওয়ার্ড লিখুন'}
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] focus:border-[var(--red)] outline-none text-sm text-[var(--ink)]"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  aria-label={showPwd ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--mute)] hover:text-[var(--ink)] cursor-pointer"
                >
                  {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {mode === 'register' && (
              <div className="space-y-1">
                <label htmlFor="auth-confirm-password" className="block text-xs font-semibold text-[var(--ink)]">
                  পাসওয়ার্ড নিশ্চিত করুন
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[var(--mute)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="auth-confirm-password"
                    type={showPwd ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      setLocalError(null);
                    }}
                    placeholder="পাসওয়ার্ডটি আবার লিখুন"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] focus:border-[var(--red)] outline-none text-sm text-[var(--ink)]"
                  />
                </div>
              </div>
            )}

            {activeError && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-[var(--red)] font-medium leading-relaxed space-y-2.5">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{activeError}</span>
                </div>
                {mode === 'register' && (duplicateEmailDetected || activeError.includes('আগেই')) && (
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="w-full py-2 px-3 rounded-lg bg-[var(--red)] text-white font-semibold text-xs cursor-pointer"
                  >
                    এই ইমেইল দিয়ে লগইন ট্যাবে যান →
                  </button>
                )}
              </div>
            )}

            {resetSentMsg && (
              <div className="flex items-start gap-2 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-700 dark:text-emerald-300 font-medium leading-relaxed">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{resetSentMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="lb-btn-shine w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[var(--red)] to-[#ff5c1a] text-white font-semibold text-sm cursor-pointer disabled:opacity-60 shadow-[0_12px_24px_-10px_rgba(255,59,0,0.55)]"
            >
              {busy
                ? 'অপেক্ষা করুন...'
                : mode === 'login'
                  ? 'ইমেইল দিয়ে লগইন করুন'
                  : 'রেজিস্ট্রেশন সম্পন্ন করুন'}
            </button>
          </form>

          <p className="text-[11px] text-center text-[var(--mute)]">
            লগইন করার পর রোল-ভিত্তিক ড্যাশবোর্ড স্বয়ংক্রিয়ভাবে চালু হবে।
          </p>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
