import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BadgeCheck, ChevronLeft, ChevronRight, Plus, ShieldCheck, Star, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

interface ReviewSectionProps {
  filterItemId?: string | null;
  headingNoun?: string;
}

const AVATAR_TONES = [
  'from-[#ff3b00] to-[#ff7a45]',
  'from-[#0f172a] to-[#334155]',
  'from-[#e03300] to-[#ff5c1a]',
  'from-[#1e293b] to-[#ff3b00]',
];

export const ReviewSection: React.FC<ReviewSectionProps> = ({ filterItemId = null, headingNoun = 'প্রোগ্রামের' }) => {
  const { reviews, products, user, setAuthPromptOpen, submitReview } = useApp();
  const [cur, setCur] = useState(0);
  const [paused, setPaused] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<string>(filterItemId || products[0]?.id || '1');
  const [rating, setRating] = useState(5);
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const dragStartX = useRef<number | null>(null);

  const visibleReviews = useMemo(() => {
    const publishedIds = new Set(products.filter((p) => p.published).map((p) => p.id));
    return reviews.filter(
      (r) =>
        r.status === 'approved' &&
        publishedIds.has(r.itemId) &&
        (filterItemId == null || r.itemId === filterItemId)
    );
  }, [reviews, products, filterItemId]);

  const count = visibleReviews.length;

  useEffect(() => {
    if (cur >= count && count > 0) {
      setCur(0);
    }
  }, [count, cur]);

  // Auto-advance timer (7s) matching review.html
  useEffect(() => {
    if (count <= 1 || paused) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setTimeout(() => {
      setCur((prev) => (prev + 1) % count);
    }, 7000);
    return () => window.clearTimeout(timer);
  }, [cur, count, paused]);

  const goTo = (idx: number) => {
    if (count === 0) return;
    setCur((idx + count) % count);
  };

  const handleOpenWrite = () => {
    if (!user) {
      setAuthPromptOpen(true);
      return;
    }
    setSelectedItem(filterItemId || products.find((p) => p.published)?.id || '1');
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setSubmitting(true);
    try {
      await submitReview(selectedItem, rating, text);
      setText('');
      setRating(5);
      setModalOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="reviews"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className={`relative overflow-hidden isolate py-14 md:py-20 bg-gradient-to-b from-[var(--card)] via-[var(--bg)] to-[var(--soft)]/60 border-y border-[var(--line)] ${
        paused ? 'lb-rev-paused' : ''
      }`}
    >
      {/* Ambient Aura */}
      <div
        aria-hidden="true"
        className="lb-rev-aura pointer-events-none absolute left-1/2 top-1/2 w-[min(980px,120vw)] aspect-[1.6] -translate-x-1/2 -translate-y-1/2 -z-10"
        style={{ background: 'radial-gradient(closest-side, rgba(255,59,0,0.14), transparent)' }}
      />

      {/* Giant Quote Accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-[4%] -top-12 -z-10 font-serif font-extrabold text-[clamp(140px,18vw,260px)] leading-none text-[var(--red)] opacity-[0.06] select-none"
      >
        &ldquo;
      </div>

      <div className="max-w-[1260px] mx-auto px-4 md:px-7">
        {/* Top Row matching review.html */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-[11px] font-extrabold tracking-[0.14em] uppercase text-[var(--red)] bg-[var(--soft)] border border-[var(--red)]/25">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Verified Student Reviews</span>
            </span>
            <h2 className="font-display text-2xl sm:text-3xl md:text-[38px] font-extrabold tracking-tight leading-[1.12] mt-3 text-[var(--ink)]">
              {filterItemId == null ? (
                <>
                  Trusted by Growing{' '}
                  <span className="bg-gradient-to-r from-[var(--red)] to-[#ff7a45] bg-clip-text text-transparent">
                    Learners &amp; Founders
                  </span>
                </>
              ) : (
                <>
                  এই {headingNoun}{' '}
                  <span className="bg-gradient-to-r from-[var(--red)] to-[#ff7a45] bg-clip-text text-transparent">
                    ভেরিফাইড রিভিউ
                  </span>
                </>
              )}
            </h2>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={handleOpenWrite}
              className="relative overflow-hidden inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full text-sm font-bold text-white bg-gradient-to-br from-[#ff5c1a] to-[var(--red)] shadow-[0_18px_32px_-12px_rgba(255,59,0,0.65)] hover:-translate-y-0.5 transition-transform cursor-pointer w-full sm:w-auto"
            >
              <Plus className="w-4 h-4 stroke-[2.6]" />
              <span>Write a Review</span>
            </button>

            {count > 1 && (
              <div className="hidden md:flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Previous review"
                  onClick={() => goTo(cur - 1)}
                  className="w-11 h-11 rounded-full grid place-items-center bg-[var(--card)] border border-[var(--line)] text-[var(--ink)] hover:bg-[var(--red)] hover:border-transparent hover:text-white shadow-sm transition-all cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  aria-label="Next review"
                  onClick={() => goTo(cur + 1)}
                  className="w-11 h-11 rounded-full grid place-items-center bg-[var(--card)] border border-[var(--line)] text-[var(--ink)] hover:bg-[var(--red)] hover:border-transparent hover:text-white shadow-sm transition-all cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* 3D Perspective Stage */}
        {count === 0 ? (
          <div className="mt-8 p-10 rounded-2xl border border-dashed border-[var(--line)] bg-[var(--card)] text-center text-[var(--mute)]">
            এখনো কোনো রিভিউ নেই। প্রথম রিভিউটি আপনিই দিন।
          </div>
        ) : (
          <>
            <div
              aria-live="polite"
              onPointerDown={(e) => {
                dragStartX.current = e.clientX;
              }}
              onPointerUp={(e) => {
                if (dragStartX.current === null) return;
                const diff = e.clientX - dragStartX.current;
                dragStartX.current = null;
                if (Math.abs(diff) > 40) {
                  goTo(cur + (diff < 0 ? 1 : -1));
                }
              }}
              className="relative min-h-[335px] sm:min-h-[310px] mt-7 md:mt-10 select-none touch-pan-y"
              style={{ perspective: '1400px' }}
            >
              {visibleReviews.map((rev, i) => {
                const half = Math.floor(count / 2);
                const o = count === 1 ? 0 : ((i - cur + count + half) % count) - half;
                const ao = Math.abs(o);
                const isOn = o === 0;
                const prod = products.find((p) => p.id === rev.itemId);
                const tone = AVATAR_TONES[i % AVATAR_TONES.length];

                return (
                  <article
                    key={isOn ? `${rev.id}-on-${cur}` : rev.id}
                    aria-hidden={!isOn}
                    onClick={() => {
                      if (!isOn) goTo(i);
                    }}
                    style={
                      {
                        ['--o']: o,
                        ['--ao']: ao,
                        ['--t']: '7000ms',
                      } as React.CSSProperties
                    }
                    className={`lb-rev-card rounded-[24px] sm:rounded-[26px] bg-[var(--card)] border border-[var(--red)]/15 p-5 sm:px-7 sm:py-6 overflow-hidden ${
                      isOn ? 'on cursor-default' : 'cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-0.5 sm:gap-1 text-amber-400" aria-label={`${rev.rating} out of 5 stars`}>
                        {Array.from({ length: 5 }).map((_, sIdx) => (
                          <Star
                            key={sIdx}
                            style={{ ['--s' as string]: sIdx }}
                            className={`lb-rev-star w-4 h-4 ${
                              sIdx < rev.rating ? 'fill-amber-400 text-amber-400 drop-shadow-[0_2px_4px_rgba(251,191,36,0.4)]' : 'opacity-25'
                            }`}
                          />
                        ))}
                      </div>

                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold tracking-wider uppercase text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-500/30 whitespace-nowrap shrink-0">
                        <span>✓ {rev.verified ? 'Verified Student' : 'Approved Review'}</span>
                      </span>
                    </div>

                    <p className="mt-3.5 text-sm sm:text-[15px] leading-relaxed font-medium text-[var(--ink)] min-h-[5.5em] sm:min-h-[6.2em] line-clamp-4">
                      &ldquo;{rev.text}&rdquo;
                    </p>

                    <div className="flex items-center gap-3 mt-4 pt-3.5 border-t border-[var(--line)]">
                      <div
                        className={`w-10 h-10 sm:w-11 sm:h-11 rounded-[12px] sm:rounded-[13px] bg-gradient-to-br ${tone} text-white grid place-items-center font-display font-bold text-sm sm:text-base shrink-0 shadow-sm`}
                      >
                        {(rev.name || 'S').charAt(0)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 font-bold text-sm sm:text-[15px] text-[var(--ink)] truncate">
                          <span className="truncate">{rev.name}</span>
                          <BadgeCheck className="w-4 h-4 text-[var(--red)] shrink-0" />
                        </div>
                        <div className="text-xs text-[var(--mute)] font-medium truncate">
                          {rev.role || 'শিক্ষার্থী'}
                          {prod ? ` · ${prod.title}` : ''}
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Thumbnail Navigation Dots / Avatars + Mobile Controls */}
            {count > 1 && (
              <div className="flex justify-center items-center gap-2.5 sm:gap-3 mt-4">
                <button
                  type="button"
                  aria-label="Previous review"
                  onClick={() => goTo(cur - 1)}
                  className="md:hidden w-9 h-9 rounded-full grid place-items-center bg-[var(--card)] border border-[var(--line)] text-[var(--ink)] active:bg-[var(--red)] active:text-white shadow-sm cursor-pointer shrink-0"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                <div className="flex items-center justify-center gap-2 sm:gap-3 flex-wrap">
                  {visibleReviews.map((rev, i) => {
                    const isActive = i === cur;
                    const tone = AVATAR_TONES[i % AVATAR_TONES.length];
                    return (
                      <button
                        key={rev.id}
                        type="button"
                        onClick={() => goTo(i)}
                        aria-label={`Show review by ${rev.name}`}
                        className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full p-[3px] transition-all duration-300 cursor-pointer ${
                          isActive
                            ? 'scale-110 opacity-100 ring-2 ring-[var(--red)] shadow-[0_10px_22px_-8px_rgba(255,59,0,0.65)]'
                            : 'opacity-55 hover:opacity-100 ring-1 ring-[var(--line)]'
                        }`}
                      >
                        <span
                          className={`w-full h-full rounded-full bg-gradient-to-br ${tone} text-white grid place-items-center font-display font-bold text-xs`}
                        >
                          {(rev.name || 'S').charAt(0)}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  aria-label="Next review"
                  onClick={() => goTo(cur + 1)}
                  className="md:hidden w-9 h-9 rounded-full grid place-items-center bg-[var(--card)] border border-[var(--line)] text-[var(--ink)] active:bg-[var(--red)] active:text-white shadow-sm cursor-pointer shrink-0"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Write a Review Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 grid place-items-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
        >
          <div className="bg-[var(--card)] text-[var(--ink)] border border-[var(--line)] rounded-2xl p-6 w-full max-w-md relative">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              aria-label="Close"
              className="absolute right-4 top-4 text-[var(--mute)] hover:text-[var(--ink)] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-xl font-bold mb-4">আপনার রিভিউ লিখুন</h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              <label className="block text-sm font-semibold space-y-1.5">
                <span>প্রোগ্রাম নির্বাচন করুন</span>
                <select
                  value={selectedItem}
                  onChange={(e) => setSelectedItem(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-[var(--ink)] text-sm font-normal"
                >
                  {products
                    .filter((p) => p.published)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                </select>
              </label>

              <label className="block text-sm font-semibold space-y-1.5">
                <span>রেটিং</span>
                <select
                  value={rating}
                  onChange={(e) => setRating(Number(e.target.value))}
                  className="w-full px-3 py-2.5 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-[var(--ink)] text-sm font-normal"
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {'★'.repeat(n)} ({n}/5)
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-sm font-semibold space-y-1.5">
                <span>আপনার অভিজ্ঞতা</span>
                <textarea
                  required
                  maxLength={400}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="কোর্স বা রিসোর্সটি সম্পর্কে আপনার মতামত লিখুন..."
                  className="w-full min-h-[100px] px-3 py-2.5 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-[var(--ink)] text-sm font-normal"
                />
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[var(--red)] to-[#ff5c1a] text-white font-semibold text-sm transition-opacity cursor-pointer disabled:opacity-60"
              >
                {submitting ? 'জমা হচ্ছে...' : 'রিভিউ জমা দিন'}
              </button>
              <p className="text-xs text-[var(--mute)]">অ্যাডমিন অনুমোদনের পর আপনার রিভিউটি প্রকাশিত হবে।</p>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
