import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { HelpCircle, Minus, Plus } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ProductFAQ } from '../types';
import { PREMIUM_EASE } from './MotionPrimitives';

interface PremiumFAQProps {
  items: ProductFAQ[];
  subtitle?: string;
  compact?: boolean;
}

export const PremiumFAQ: React.FC<PremiumFAQProps> = ({
  items,
  subtitle = 'কোর্স, পেমেন্ট ও অ্যাক্সেস সংক্রান্ত সাধারণ প্রশ্নের উত্তর',
  compact = false,
}) => {
  const { site, navigate } = useApp();
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  if (!items || items.length === 0) return null;

  return (
    <section id="faq" className={compact ? 'space-y-5' : 'py-14 md:py-16'}>
      <div className={compact ? '' : 'max-w-[1360px] mx-auto px-4 md:px-7'}>
        <div className={`text-center max-w-2xl mx-auto space-y-2 ${compact ? 'mb-6' : 'mb-10'}`}>
          <div className="inline-flex items-center justify-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--red)]">
            <HelpCircle className="w-3.5 h-3.5" />
            <span>Quick Answers</span>
          </div>
          <h2 className="font-display text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight text-[var(--ink)]">
            FAQ
          </h2>
          <p className="text-sm md:text-base text-[var(--mute)]">{subtitle}</p>
        </div>

        <div className={compact ? 'space-y-3' : 'max-w-[820px] mx-auto space-y-3'}>
          {items.map((item, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div
                key={idx}
                className={`rounded-2xl border transition-all duration-200 ${
                  isOpen
                    ? 'bg-[var(--card)] border-[var(--red)]/40 shadow-[0_16px_36px_-22px_rgba(255,59,0,0.22)]'
                    : 'bg-[var(--card)] border-[var(--line)] hover:border-[var(--red)]/30'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setOpenIdx(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="w-full px-4 py-3.5 sm:px-5 sm:py-4 md:px-6 flex items-center justify-between gap-3 sm:gap-4 text-left cursor-pointer active:scale-[0.995] transition-transform"
                >
                  <div className="flex items-center gap-3 sm:gap-3.5 min-w-0">
                    <span
                      className={`w-8 h-8 rounded-xl grid place-items-center font-display font-bold text-xs shrink-0 tabular-nums transition-colors duration-200 ${
                        isOpen
                          ? 'bg-[var(--red)] text-white shadow-sm'
                          : 'bg-[var(--soft)] text-[var(--red)]'
                      }`}
                    >
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="font-semibold text-[15px] md:text-base text-[var(--ink)] leading-snug">
                      {item.q}
                    </span>
                  </div>

                  <span
                    className={`w-8 h-8 rounded-lg border grid place-items-center shrink-0 transition-all duration-200 ${
                      isOpen
                        ? 'border-[var(--red)] bg-[var(--soft)] text-[var(--red)] rotate-180'
                        : 'border-[var(--line)] text-[var(--mute)]'
                    }`}
                  >
                    {isOpen ? <Minus className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                  </span>
                </button>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.25, ease: PREMIUM_EASE }}
                      className="overflow-hidden"
                    >
                      <div className="px-4 pb-4 sm:px-5 sm:pb-5 md:px-6 sm:pl-[64px] md:pl-[72px] text-sm md:text-[15px] text-[var(--mute)] leading-relaxed">
                        {item.a}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>

        {!compact && (
          <div className="max-w-[820px] mx-auto mt-6 px-5 py-4 rounded-2xl bg-[var(--soft)] border border-[var(--line)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-sm text-[var(--ink)]">
              <span className="font-semibold">আরও কোনো প্রশ্ন আছে?</span>{' '}
              <span className="text-[var(--mute)]">আমাদের সাপোর্ট টিমের সাথে সরাসরি কথা বলুন।</span>
            </div>
            <button
              type="button"
              onClick={() => navigate('/#contact')}
              className="lb-btn-shine px-4 py-2 rounded-xl bg-[var(--red)] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              {site.ph ? `হেল্পলাইন: ${site.ph}` : 'যোগাযোগ করুন'}
            </button>
          </div>
        )}
      </div>
    </section>
  );
};
