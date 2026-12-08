import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowUpRight,
  Bot,
  MessageSquare,
  RotateCcw,
  Send,
  Sparkles,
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
  if (type === 'template') return 'Template / Kit';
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

  const sendQuestion = async (rawText: string) => {
    const clean = rawText.trim().slice(0, 500);
    if (!clean || loading) return;

    const userMsg: ChatMessage = {
      id: `u_${Date.now().toString(36)}`,
      role: 'user',
      text: clean,
    };

    const historyPayload = messages
      .filter((m) => !m.isError)
      .slice(-8)
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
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

  return (
    <div className="fixed right-4 sm:right-6 bottom-4 sm:bottom-6 z-40 flex flex-col items-end gap-3 pointer-events-none">
      <AnimatePresence>
        {open && (
          <motion.section
            aria-label={aiConfig.botName}
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.96 }}
            transition={{ duration: 0.22, ease: PREMIUM_EASE }}
            className="pointer-events-auto w-[min(calc(100vw-2rem),395px)] h-[min(78vh,560px)] rounded-2xl bg-[var(--card)] border border-[var(--line)] shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-4 py-3 bg-[#101014] text-white flex items-center justify-between gap-2 shrink-0 border-b border-white/10">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="relative w-9 h-9 rounded-xl overflow-hidden bg-[#ff3b00] ring-1 ring-white/20 shrink-0">
                  <img
                    src={site.logo || BRAND_LOGO_IMG}
                    alt={aiConfig.botName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-[#101014]" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold leading-tight truncate flex items-center gap-1.5">
                    <span>{aiConfig.botName}</span>
                    <Sparkles className="w-3.5 h-3.5 text-[#ff611d] shrink-0" />
                  </div>
                  <div className="text-[11px] text-white/65 truncate">
                    লাইভ কোর্স, eBook ও সাপোর্ট সহকারী
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {messages.length > 0 && (
                  <button
                    type="button"
                    onClick={handleReset}
                    title="নতুন চ্যাট শুরু করুন"
                    aria-label="Reset conversation"
                    className="w-8 h-8 rounded-lg hover:bg-white/10 grid place-items-center text-white/75 hover:text-white transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  title="বন্ধ করুন"
                  aria-label="Close AI chat"
                  className="w-8 h-8 rounded-lg hover:bg-white/10 grid place-items-center text-white/75 hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Messages Pane */}
            <div className="flex-1 overflow-y-auto px-3.5 py-4 space-y-3.5 bg-[var(--bg)]/60">
              {/* Welcome Bubble */}
              <div className="flex items-start gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-[#ff3b00]/12 text-[#ff3b00] grid place-items-center shrink-0 mt-0.5">
                  <Bot className="w-4 h-4" />
                </div>
                <div className="max-w-[85%] rounded-2xl rounded-tl-sm bg-[var(--card)] border border-[var(--line)] px-3.5 py-2.5 text-[13px] leading-relaxed text-[var(--ink)] shadow-xs whitespace-pre-line">
                  {aiConfig.welcomeMsg}
                </div>
              </div>

              {/* Starter Prompts */}
              {messages.length === 0 && starterPrompts.length > 0 && (
                <div className="pl-9 flex flex-wrap gap-1.5">
                  {starterPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendQuestion(prompt)}
                      className="text-left text-xs px-3 py-1.5 rounded-xl border border-[var(--line)] bg-[var(--card)] hover:border-[var(--red)] hover:text-[var(--red)] text-[var(--ink)] transition-colors cursor-pointer"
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
                    <div className="max-w-[84%] rounded-2xl rounded-tr-sm bg-gradient-to-br from-[#ff3b00] to-[#ff5c1a] text-white px-3.5 py-2.5 text-[13px] leading-relaxed shadow-sm whitespace-pre-line">
                      {msg.text}
                    </div>
                  ) : (
                    <div className="flex items-start gap-2.5 max-w-[92%]">
                      <div
                        className={`w-7 h-7 rounded-lg grid place-items-center shrink-0 mt-0.5 ${
                          msg.isError
                            ? 'bg-red-500/15 text-red-600'
                            : 'bg-[#ff3b00]/12 text-[#ff3b00]'
                        }`}
                      >
                        {msg.isError ? (
                          <AlertCircle className="w-4 h-4" />
                        ) : (
                          <Bot className="w-4 h-4" />
                        )}
                      </div>
                      <div className="space-y-2 min-w-0">
                        <div
                          className={`rounded-2xl rounded-tl-sm px-3.5 py-2.5 text-[13px] leading-relaxed whitespace-pre-line ${
                            msg.isError
                              ? 'bg-red-500/10 border border-red-500/30 text-red-700 dark:text-red-300'
                              : 'bg-[var(--card)] border border-[var(--line)] text-[var(--ink)] shadow-xs'
                          }`}
                        >
                          <div>{msg.text}</div>
                          {msg.isError && msg.retryPrompt && !loading && (
                            <button
                              type="button"
                              onClick={() => {
                                setMessages((prev) => prev.filter((m) => m.id !== msg.id));
                                void sendQuestion(msg.retryPrompt!);
                              }}
                              className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-red-600 text-white text-[11px] font-semibold hover:bg-red-700 transition-colors cursor-pointer"
                            >
                              <RotateCcw className="w-3 h-3" />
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
                                  className="w-full text-left flex items-center gap-2.5 p-2 rounded-xl bg-[var(--card)] border border-[var(--line)] hover:border-[var(--red)] transition-colors cursor-pointer group"
                                >
                                  <img
                                    src={p.img}
                                    alt={p.title}
                                    referrerPolicy="no-referrer"
                                    className="w-12 h-10 rounded-lg object-cover bg-[var(--soft)] shrink-0"
                                  />
                                  <div className="min-w-0 flex-1">
                                    <div className="text-[10px] font-semibold uppercase tracking-wide text-[var(--mute)]">
                                      {getTypeLabel(p.type)}
                                    </div>
                                    <div className="text-xs font-bold text-[var(--ink)] truncate group-hover:text-[var(--red)] transition-colors">
                                      {p.title}
                                    </div>
                                    <div
                                      className={`text-xs font-bold font-mono-num ${
                                        isFree ? 'text-[var(--red)]' : 'text-[var(--ink)]'
                                      }`}
                                    >
                                      {isFree ? 'Free' : formatPrice(p.price)}
                                    </div>
                                  </div>
                                  <ArrowUpRight className="w-4 h-4 text-[var(--mute)] group-hover:text-[var(--red)] shrink-0" />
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
                  <div className="w-7 h-7 rounded-lg bg-[#ff3b00]/12 text-[#ff3b00] grid place-items-center shrink-0 mt-0.5">
                    <Bot className="w-4 h-4" />
                  </div>
                  <div className="rounded-2xl rounded-tl-sm bg-[var(--card)] border border-[var(--line)] px-4 py-3 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--red)] animate-bounce [animation-delay:-0.2s]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--red)] animate-bounce [animation-delay:-0.1s]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--red)] animate-bounce" />
                  </div>
                </div>
              )}

              <div ref={scrollEndRef} />
            </div>

            {/* Input Form */}
            <form
              onSubmit={handleSubmit}
              className="p-3 bg-[var(--card)] border-t border-[var(--line)] flex items-center gap-2 shrink-0"
            >
              <input
                ref={inputRef}
                type="text"
                value={input}
                maxLength={500}
                onChange={(e) => setInput(e.target.value)}
                placeholder="কোর্স, eBook বা পেমেন্ট নিয়ে প্রশ্ন লিখুন..."
                disabled={loading}
                className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-sm text-[var(--ink)] placeholder:text-[var(--mute)] focus:outline-none focus:border-[var(--red)]"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                aria-label="Send message"
                className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#ff3b00] to-[#ff5c1a] text-white grid place-items-center shadow-md hover:opacity-95 disabled:opacity-45 transition-opacity cursor-pointer shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Floating Trigger Button */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? 'AI চ্যাট বন্ধ করুন' : `${aiConfig.botName} খুলুন`}
        className="pointer-events-auto flex items-center gap-2.5 pl-3 pr-4 py-2.5 rounded-2xl bg-[#101014] dark:bg-[var(--card)] text-white dark:text-[var(--ink)] border border-white/15 dark:border-[var(--line)] shadow-[0_14px_34px_-10px_rgba(255,59,0,0.55)] hover:scale-[1.03] active:scale-[0.98] transition-transform cursor-pointer"
      >
        <span className="relative w-8 h-8 rounded-xl bg-gradient-to-br from-[#ff3b00] to-[#ff611d] text-white grid place-items-center shrink-0">
          {open ? <X className="w-4 h-4" /> : <MessageSquare className="w-4 h-4" />}
          {!open && (
            <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-[#101014] dark:ring-[var(--card)]" />
          )}
        </span>
        <span className="text-xs sm:text-sm font-bold tracking-tight whitespace-nowrap">
          {open ? 'বন্ধ করুন' : 'AI সহকারী'}
        </span>
      </button>
    </div>
  );
};
