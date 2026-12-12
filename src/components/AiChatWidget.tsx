import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowUp,
  ArrowUpRight,
  RotateCcw,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BRAND_LOGO_IMG } from '../data/defaults';
import { Product } from '../types';
import { PREMIUM_EASE } from './MotionPrimitives';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  recommendedProductIds?: string[];
  isError?: boolean;
  retryPrompt?: string;
}

function getTypeLabel(type: Product['type']): string {
  if (type === 'ebook') return 'eBook / PDF';
  if (type === 'master') return 'Masterclass';
  if (type === 'template') return 'Shop / Digital Product';
  return 'Course';
}

export const AiChatWidget: React.FC = () => {
  const {
    route,
    site,
    products,
    aiConfig,
    formatPrice,
    navigate,
    recordAiChatLog,
  } = useApp();

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const publishedProductsMap = useMemo(() => {
    const map = new Map<string, Product>();
    for (const p of products) {
      if (p.published) map.set(p.id, p);
    }
    return map;
  }, [products]);

  useEffect(() => {
    if (open) {
      setTimeout(() => {
        scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    }
  }, [open, messages, loading]);

  useEffect(() => {
    if (open) {
      const t = window.setTimeout(() => inputRef.current?.focus(), 140);
      return () => window.clearTimeout(t);
    }
  }, [open]);

  if (route.name === 'admin' || !aiConfig.enabled) {
    return null;
  }

  const sendQuestion = async (rawText: string, options?: { skipAppendUser?: boolean }) => {
    const clean = rawText.trim().slice(0, 500);
    if (!clean || loading) return;

    const cleanHistory = messages.filter((m) => !m.isError);
    if (
      options?.skipAppendUser &&
      cleanHistory.length > 0 &&
      cleanHistory[cleanHistory.length - 1].role === 'user' &&
      cleanHistory[cleanHistory.length - 1].text === clean
    ) {
      cleanHistory.pop();
    }

    const historyPayload = cleanHistory
      .slice(-8)
      .map((m) => ({ role: m.role, text: m.text }));

    if (!options?.skipAppendUser) {
      const userMsg: ChatMessage = {
        id: `u_${Date.now().toString(36)}`,
        role: 'user',
        text: clean,
      };
      setMessages((prev) => [...prev, userMsg]);
      setInput('');
    }
    setLoading(true);

    const requestPayload = JSON.stringify({
      message: clean,
      history: historyPayload,
      currentPath: typeof window !== 'undefined' ? window.location.pathname : '/',
    });

    try {
      let resp = await fetch('/api/ai-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: requestPayload,
      });

      if (resp.status === 503) {
        await new Promise((resolve) => setTimeout(resolve, 1000));
        resp = await fetch('/api/ai-chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: requestPayload,
        });
      }

      const data = (await resp.json().catch(() => ({}))) as {
        reply?: string;
        recommendedProductIds?: string[];
        error?: string;
      };

      if (!resp.ok || !data.reply) {
        setMessages((prev) => [
          ...prev,
          {
            id: `err_${Date.now().toString(36)}`,
            role: 'assistant',
            text: data.error || `AI উত্তর দিতে সমস্যা হয়েছে (HTTP ${resp.status})। অনুগ্রহ করে একটু পর আবার চেষ্টা করুন।`,
            isError: true,
            retryPrompt: clean,
          },
        ]);
        return;
      }

      const recIds = Array.isArray(data.recommendedProductIds)
        ? data.recommendedProductIds.filter((id) => publishedProductsMap.has(id))
        : [];

      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now().toString(36)}`,
          role: 'assistant',
          text: data.reply!,
          recommendedProductIds: recIds,
        },
      ]);

      // Log Q&A for verified signed-in students so Admin can review & refine answers
      recordAiChatLog({
        question: clean,
        answer: data.reply!,
        recommendedIds: recIds,
      });
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err_${Date.now().toString(36)}`,
          role: 'assistant',
          text: 'সার্ভারের সাথে সংযোগ করা যায়নি। ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।',
          isError: true,
          retryPrompt: clean,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendQuestion(input);
  };

  const handleReset = () => {
    setMessages([]);
    setInput('');
  };

  const handleOpenProduct = (p: Product) => {
    const target = p.type === 'ebook' ? `/ebook/${p.id}` : `/course/${p.id}`;
    navigate(target);
    if (typeof window !== 'undefined' && window.innerWidth < 640) {
      setOpen(false);
    }
  };

  const starterPrompts = aiConfig.suggestedPrompts.length
    ? aiConfig.suggestedPrompts
    : [
        'কোন কোন কোর্স এখন পাওয়া যাচ্ছে?',
        'ফ্রি কোন eBook বা PDF গাইড আছে?',
        'কোর্স কেনার পর কীভাবে অ্যাক্সেস পাব?',
      ];

  const brandLogo = site.logo || BRAND_LOGO_IMG;
  const brandTitle = aiConfig.botName || site.sn || 'LearnBiz Academy';
  const poweredByLabel = site.sn || 'LearnBiz Academy';
  const isWorkspaceRoute = route.name === 'dashboard';

  return (
    <div className="fixed right-4 sm:right-6 bottom-4 sm:bottom-6 z-40 flex flex-col items-end gap-3.5 pointer-events-none">
      <AnimatePresence>
        {open && (
          <motion.section
            aria-label={brandTitle}
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.96 }}
            transition={{ duration: 0.22, ease: PREMIUM_EASE }}
            className="pointer-events-auto w-[min(calc(100vw-2rem),390px)] h-[min(74vh,535px)] rounded-[22px] bg-white dark:bg-[#07070a] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 shadow-[0_24px_60px_-15px_rgba(15,23,42,0.2)] dark:shadow-[0_24px_60px_-15px_rgba(0,0,0,0.75)] flex flex-col overflow-hidden transition-colors"
          >
            {/* Header */}
            <div className="relative px-4 py-3 bg-white dark:bg-[#111217] border-b border-slate-200 dark:border-white/[0.08] flex items-center justify-center gap-2 shrink-0">
              <span className="w-6 h-6 rounded-lg overflow-hidden shrink-0 border border-slate-200 dark:border-white/15 bg-white">
                <img
                  src={brandLogo}
                  alt={brandTitle}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </span>
              <div className="text-sm font-bold tracking-tight text-slate-900 dark:text-white truncate max-w-[65%] text-center">
                {brandTitle}
              </div>

              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={handleReset}
                  title="নতুন চ্যাট শুরু করুন"
                  aria-label="Reset conversation"
                  className="absolute right-3 w-8 h-8 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 grid place-items-center text-slate-500 dark:text-white/65 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Chat Canvas */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 bg-white dark:bg-[#07070a]">
              {/* Welcome Bubble */}
              <div className="flex items-start gap-2.5">
                <div className="w-9 h-9 rounded-full bg-white border border-slate-200 dark:border-white/15 p-0.5 shrink-0 shadow-xs overflow-hidden flex items-center justify-center">
                  <img
                    src={brandLogo}
                    alt={brandTitle}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover rounded-full"
                  />
                </div>
                <div className="max-w-[82%] rounded-2xl bg-slate-100 dark:bg-[#1b1c22] px-4 py-2.5 text-[13.5px] leading-relaxed text-slate-900 dark:text-white/95 whitespace-pre-line">
                  {aiConfig.welcomeMsg}
                </div>
              </div>

              {/* Starter Prompts */}
              {messages.length === 0 && starterPrompts.length > 0 && (
                <div className="pl-[46px] flex flex-wrap gap-1.5">
                  {starterPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendQuestion(prompt)}
                      className="text-left text-xs px-3 py-1.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#14151a] hover:border-[#ff3b00] dark:hover:border-[#ff4d1a] text-slate-700 dark:text-white/80 hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              )}

              {/* Message History */}
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  {msg.role === 'user' ? (
                    <div className="max-w-[82%] rounded-2xl rounded-tr-sm bg-gradient-to-br from-[#ff3b00] to-[#ff5c1a] text-white px-4 py-2.5 text-[13.5px] leading-relaxed shadow-sm whitespace-pre-line">
                      {msg.text}
                    </div>
                  ) : (
                    <div className="flex items-start gap-2.5 max-w-[92%]">
                      {msg.isError ? (
                        <div className="w-9 h-9 rounded-full bg-red-500/15 text-red-500 dark:text-red-400 grid place-items-center shrink-0">
                          <AlertCircle className="w-4 h-4" />
                        </div>
                      ) : (
                        <div className="w-9 h-9 rounded-full bg-white border border-slate-200 dark:border-white/15 p-0.5 shrink-0 shadow-xs overflow-hidden flex items-center justify-center">
                          <img
                            src={brandLogo}
                            alt={brandTitle}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover rounded-full"
                          />
                        </div>
                      )}
                      <div className="space-y-2 min-w-0">
                        <div
                          className={`rounded-2xl rounded-tl-sm px-4 py-2.5 text-[13.5px] leading-relaxed whitespace-pre-line ${
                            msg.isError
                              ? 'bg-red-50 dark:bg-red-500/12 border border-red-200 dark:border-red-500/30 text-red-700 dark:text-red-200'
                              : 'bg-slate-100 dark:bg-[#1b1c22] text-slate-900 dark:text-white/95'
                          }`}
                        >
                          <div>{msg.text}</div>
                          {msg.isError && msg.retryPrompt && !loading && (
                            <button
                              type="button"
                              onClick={() => {
                                setMessages((prev) => prev.filter((m) => m.id !== msg.id));
                                void sendQuestion(msg.retryPrompt!, { skipAppendUser: true });
                              }}
                              className="mt-2.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 transition-colors cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>আবার চেষ্টা করুন</span>
                            </button>
                          )}
                        </div>

                        {/* Recommended Live Catalog Cards */}
                        {msg.recommendedProductIds && msg.recommendedProductIds.length > 0 && (
                          <div className="space-y-1.5">
                            {msg.recommendedProductIds.map((pid) => {
                              const p = publishedProductsMap.get(pid);
                              if (!p) return null;
                              const isFree = Number(p.price || 0) <= 0;
                              return (
                                <button
                                  key={p.id}
                                  type="button"
                                  onClick={() => handleOpenProduct(p)}
                                  className="w-full text-left flex items-center gap-2.5 p-2 rounded-xl bg-slate-50 dark:bg-[#14151a] border border-slate-200 dark:border-white/10 hover:border-[#ff3b00] dark:hover:border-[#ff4d1a] transition-colors cursor-pointer group"
                                >
                                  <img
                                    src={p.img}
                                    alt={p.title}
                                    referrerPolicy="no-referrer"
                                    className="w-12 h-10 rounded-lg object-cover bg-slate-200 dark:bg-white/5 shrink-0"
                                  />
                                  <div className="min-w-0 flex-1">
                                    <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-white/50">
                                      {getTypeLabel(p.type)}
                                    </div>
                                    <div className="text-xs font-bold text-slate-900 dark:text-white truncate group-hover:text-[#ff3b00] dark:group-hover:text-[#ff611d] transition-colors">
                                      {p.title}
                                    </div>
                                    <div
                                      className={`text-xs font-bold font-mono-num ${
                                        isFree ? 'text-[#ff3b00] dark:text-[#ff611d]' : 'text-slate-700 dark:text-white/90'
                                      }`}
                                    >
                                      {isFree ? 'Free' : formatPrice(p.price)}
                                    </div>
                                  </div>
                                  <ArrowUpRight className="w-4 h-4 text-slate-400 dark:text-white/45 group-hover:text-[#ff3b00] dark:group-hover:text-[#ff611d] shrink-0" />
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))}

              {/* Typing Indicator */}
              {loading && (
                <div className="flex items-start gap-2.5">
                  <div className="w-9 h-9 rounded-full bg-white border border-slate-200 dark:border-white/15 p-0.5 shrink-0 shadow-xs overflow-hidden flex items-center justify-center">
                    <img
                      src={brandLogo}
                      alt={brandTitle}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover rounded-full"
                    />
                  </div>
                  <div className="rounded-2xl rounded-tl-sm bg-slate-100 dark:bg-[#1b1c22] px-4 py-3.5 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#ff5c1a] animate-bounce [animation-delay:-0.2s]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-[#ff5c1a] animate-bounce [animation-delay:-0.1s]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-[#ff5c1a] animate-bounce" />
                  </div>
                </div>
              )}

              <div ref={scrollEndRef} />
            </div>

            {/* Capsule Input Bar + Powered By Footer */}
            <div className="px-3.5 pt-2 pb-3 bg-white dark:bg-[#07070a] border-t border-slate-100 dark:border-white/[0.06] shrink-0">
              <form
                onSubmit={handleSubmit}
                className="flex items-center gap-2 rounded-full bg-slate-50 dark:bg-[#15161c] border border-slate-200 dark:border-white/12 pl-4 pr-1.5 py-1.5 focus-within:border-slate-400 dark:focus-within:border-white/25 transition-colors"
              >
                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  maxLength={500}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Type a message..."
                  disabled={loading}
                  className="flex-1 min-w-0 bg-transparent text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/45 focus:outline-none focus-visible:outline-none"
                />
                <button
                  type="submit"
                  disabled={loading || !input.trim()}
                  aria-label="Send message"
                  className="w-9 h-9 rounded-full bg-[#ff3b00] hover:bg-[#ff531a] disabled:bg-slate-200 dark:disabled:bg-[#242736] text-white disabled:text-slate-400 dark:disabled:text-white/55 grid place-items-center transition-colors cursor-pointer shrink-0"
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
              </form>
              <div className="mt-2 text-center text-[11px] text-slate-400 dark:text-white/55 tracking-tight">
                Powered by {poweredByLabel}
              </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Closed Callout Card Above Button (Public pages only — keep dashboard/classroom unobstructed) */}
      <AnimatePresence>
        {!open && !isWorkspaceRoute && (
          <motion.button
            type="button"
            initial={{ opacity: 0, y: 8, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.95 }}
            transition={{ duration: 0.18, ease: PREMIUM_EASE }}
            onClick={() => setOpen(true)}
            className="pointer-events-auto relative px-4 py-2 rounded-2xl bg-white dark:bg-[#07070a] text-slate-900 dark:text-white border border-slate-200 dark:border-white/15 shadow-[0_12px_28px_-8px_rgba(15,23,42,0.18)] hover:border-[var(--red)] transition-colors cursor-pointer text-xs sm:text-[13px] font-semibold tracking-tight whitespace-nowrap"
          >
            <span>Hey, need help?</span>
            <span
              aria-hidden="true"
              className="absolute -bottom-1.5 right-5 w-3 h-3 rotate-45 bg-white dark:bg-[#07070a] border-r border-b border-slate-200 dark:border-white/15"
            />
          </motion.button>
        )}
      </AnimatePresence>

      {/* Floating Circular Brand Logo / Close Button */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? 'AI চ্যাট বন্ধ করুন' : 'Hey, need help?'}
        className={`pointer-events-auto relative ${
          isWorkspaceRoute && !open ? 'w-11 h-11' : 'w-14 h-14'
        } rounded-full overflow-hidden grid place-items-center transition-transform hover:scale-[1.05] active:scale-[0.96] cursor-pointer shadow-[0_12px_28px_-8px_rgba(15,23,42,0.28)] ${
          open
            ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
            : 'bg-white dark:bg-[#07070a] ring-2 ring-slate-200 dark:ring-white/20'
        }`}
      >
        {open ? (
          <X className="w-6 h-6" />
        ) : (
          <img
            src={brandLogo}
            alt={brandTitle}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        )}
      </button>
    </div>
  );
};
