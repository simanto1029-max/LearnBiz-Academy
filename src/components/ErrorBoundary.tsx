import React, { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

function clearAppCaches(): void {
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && k.startsWith('lb_cache_')) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
  } catch {
    // ignore storage errors
  }
}

function isChunkLoadError(message: string): boolean {
  return /Failed to fetch dynamically imported module|Importing a module script failed|Loading chunk|Unable to preload CSS|error loading dynamically imported module/i.test(
    message
  );
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'একটি অপ্রত্যাশিত ত্রুটি ঘটেছে।',
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught application error:', error, errorInfo);
    if (typeof window !== 'undefined' && isChunkLoadError(error.message || '')) {
      try {
        const last = Number(sessionStorage.getItem('lb_eb_reload_ts') || '0');
        if (Date.now() - last > 12000) {
          sessionStorage.setItem('lb_eb_reload_ts', String(Date.now()));
          clearAppCaches();
          window.location.reload();
        }
      } catch {
        // ignore
      }
    }
  }

  handleSafeReload = () => {
    clearAppCaches();
    window.location.reload();
  };

  handleGoHome = () => {
    clearAppCaches();
    window.location.assign('/');
  };

  render() {
    if (this.state.hasError) {
      let friendly = 'পৃষ্ঠাটি লোড করতে সমস্যা হয়েছে। অনুগ্রহ করে পুনরায় চেষ্টা করুন।';
      if (this.state.errorMessage.includes('Missing or insufficient permissions')) {
        friendly = 'এই তথ্যে প্রবেশের অনুমতি নেই। অনুগ্রহ করে সঠিক অ্যাকাউন্ট দিয়ে লগইন করুন।';
      } else if (isChunkLoadError(this.state.errorMessage)) {
        friendly = 'ওয়েবসাইটের নতুন ভার্সন আপডেট হয়েছে। অনুগ্রহ করে রিলোড করুন।';
      }
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[var(--bg)] text-[var(--ink)]">
          <div className="max-w-md w-full bg-[var(--card)] border border-[var(--line)] rounded-2xl p-8 text-center">
            <div className="w-12 h-12 mx-auto mb-4 rounded-xl bg-[var(--soft)] text-[var(--red)] grid place-items-center font-display font-bold text-xl">
              !
            </div>
            <h2 className="text-xl font-bold mb-2">কিছু একটা সমস্যা হয়েছে</h2>
            <p className="text-sm text-[var(--mute)] mb-6">{friendly}</p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={this.handleSafeReload}
                className="px-5 py-2.5 rounded-lg bg-[var(--red)] hover:bg-[var(--red-d)] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                পুনরায় লোড করুন
              </button>
              <button
                type="button"
                onClick={this.handleGoHome}
                className="px-5 py-2.5 rounded-lg border border-[var(--line)] hover:border-[var(--red)] text-[var(--ink)] text-sm font-semibold transition-colors cursor-pointer"
              >
                হোমপেজে ফিরুন
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

