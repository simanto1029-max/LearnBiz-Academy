import React, { useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const AuthModal: React.FC = () => {
  const { authPromptOpen, setAuthPromptOpen, loginWithGoogle } = useApp();
  const [busy, setBusy] = useState(false);

  if (!authPromptOpen) return null;

  const handleGoogleLogin = async () => {
    setBusy(true);
    try {
      await loginWithGoogle();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 grid place-items-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) setAuthPromptOpen(false);
      }}
    >
      <div className="bg-[var(--card)] text-[var(--ink)] border border-[var(--line)] rounded-2xl p-7 max-w-md w-full relative space-y-5 text-center">
        <button
          type="button"
          onClick={() => !busy && setAuthPromptOpen(false)}
          aria-label="Close"
          className="lb-press absolute right-4 top-4 text-[var(--mute)] hover:text-[var(--ink)] cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="w-12 h-12 mx-auto rounded-xl bg-[var(--soft)] text-[var(--red)] grid place-items-center">
          <ShieldCheck className="w-6 h-6" />
        </div>

        <div>
          <h3 className="text-2xl font-bold">LearnBiz অ্যাকাউন্টে লগইন</h3>
          <p className="text-sm text-[var(--mute)] mt-1.5">
            আপনার গুগল অ্যাকাউন্ট দিয়ে সাইন ইন করে কোর্সে ভর্তি হোন এবং স্টুডেন্ট ড্যাশবোর্ড অ্যাক্সেস করুন।
          </p>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={handleGoogleLogin}
          className="lb-btn-shine w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[var(--red)] to-[#ff5c1a] text-white font-semibold text-sm flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60 shadow-[0_12px_24px_-10px_rgba(255,59,0,0.55)]"
        >
          <svg className="w-5 h-5 bg-white rounded-full p-0.5" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#EA4335"
              d="M12 10.2v3.9h5.4c-.2 1.2-1.4 3.6-5.4 3.6-3.2 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.1 14.6 2 12 2 6.5 2 2 6.5 2 12s4.5 10 10 10c5.8 0 9.6-4.1 9.6-9.8 0-.7-.1-1.2-.2-2H12z"
            />
          </svg>
          <span>{busy ? 'সাইন ইন হচ্ছে...' : 'Continue with Google'}</span>
        </button>

        <p className="text-xs text-[var(--mute)]">
          লগইন করার পর রোল-ভিত্তিক ড্যাশবোর্ড স্বয়ংক্রিয়ভাবে চালু হবে।
        </p>
      </div>
    </div>
  );
};
