import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Quote, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { FOUNDER_PORTRAIT_IMG } from '../data/defaults';
import { ProductType } from '../types';
import { HeroSection } from './HeroSection';
import { PREMIUM_EASE, Reveal, StaggerGrid, StaggerItem } from './MotionPrimitives';
import { PremiumFAQ } from './PremiumFAQ';
import { ProductCard } from './ProductCard';
import { ReviewSection } from './ReviewSection';

export const HomePage: React.FC = () => {
  const { site, products, navigate, showToast } = useApp();
  const [activeTab, setActiveTab] = useState<'all' | ProductType>('all');
  const [videoModalOpen, setVideoModalOpen] = useState(false);

  const publishedProducts = useMemo(() => products.filter((p) => p.published), [products]);

  const filteredProducts = useMemo(() => {
    if (activeTab === 'all') return publishedProducts;
    return publishedProducts.filter((p) => p.type === activeTab);
  }, [publishedProducts, activeTab]);

  const founderParts = (site.fn || '').split(',').map((s) => s.trim()).filter(Boolean);
  const founderName = founderParts[0] || site.fn || 'Simanto Islam';
  const founderRole = founderParts.slice(1).join(', ') || 'Founder & CEO';

  const tabs: { key: 'all' | ProductType; label: string }[] = [
    { key: 'all', label: 'সব' },
    { key: 'course', label: 'Courses' },
    { key: 'master', label: 'Masterclass' },
    { key: 'ebook', label: 'eBooks' },
    { key: 'template', label: 'Templates' },
  ];

  const handleOpenVideo = () => {
    if (/^https?:\/\//.test(site.howto || '')) {
      setVideoModalOpen(true);
    } else {
      showToast('ভিডিও লিংক এখনো যুক্ত করা হয়নি');
    }
  };

  return (
    <div>
      {/* Hero Section */}
      <HeroSection onOpenVideo={handleOpenVideo} />

      {/* Programs Catalog (No Search, Single-Line Centered Filter Tabs, Centered Cards) */}
      <section id="programs" className="py-10 md:py-14">
        <div className="max-w-[1360px] mx-auto px-4 md:px-7">
          <Reveal>
            <div className="text-center mb-6 sm:mb-7 space-y-2">
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-[var(--ink)]">
                সকল <span className="text-[var(--red)]">প্রোগ্রাম</span>
              </h2>
              <p className="text-sm sm:text-base text-[var(--mute)] max-w-xl mx-auto">
                আপনার দক্ষতা ও ডিজিটাল বিজনেস গ্রোথের জন্য প্র্যাক্টিক্যাল কোর্স ও রিসোর্স
              </p>
            </div>
          </Reveal>

          {/* Centered Single-Line Filter Tabs (PC + Mobile) */}
          <Reveal delay={0.05}>
            <div className="flex justify-center mb-8 sm:mb-10">
              <div className="inline-flex flex-nowrap items-center justify-center gap-0.5 sm:gap-1 p-1 sm:p-1.5 bg-[var(--card)] border border-[var(--line)] rounded-full max-w-full overflow-x-auto">
                {tabs.map((t) => {
                  const active = activeTab === t.key;
                  return (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => setActiveTab(t.key)}
                      aria-pressed={active}
                      className={`relative px-2.5 sm:px-4 py-1.5 rounded-full text-[11px] sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        active ? 'text-white' : 'text-[var(--ink)] hover:text-[var(--red)]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="home-catalog-tab"
                          transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                          className="absolute inset-0 rounded-full bg-[var(--red)]"
                        />
                      )}
                      <span className="relative z-10">{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </Reveal>

          {filteredProducts.length === 0 ? (
            <div className="p-10 rounded-2xl border border-dashed border-[var(--line)] text-center text-[var(--mute)] max-w-xl mx-auto">
              এই বিভাগে কোনো প্রোগ্রাম পাওয়া যায়নি।
            </div>
          ) : (
            <StaggerGrid key={activeTab} className="flex flex-wrap justify-center gap-6">
              {filteredProducts.map((item) => (
                <StaggerItem
                  key={item.id}
                  className="w-full sm:w-[calc(50%-12px)] lg:w-[calc(33.333%-16px)] max-w-[420px]"
                >
                  <ProductCard product={item} />
                </StaggerItem>
              ))}
            </StaggerGrid>
          )}
        </div>
      </section>

      {/* Editorial Seamless Founder Quotation Section */}
      <section id="founder" className="relative overflow-hidden isolate py-14 md:py-20">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/4 top-1/2 -translate-y-1/2 w-[min(640px,90vw)] aspect-square -z-10 opacity-70"
          style={{
            background: 'radial-gradient(closest-side, rgba(255,59,0,0.08), transparent)',
          }}
        />

        <Reveal className="max-w-[1160px] mx-auto px-4 md:px-7 grid grid-cols-1 md:grid-cols-[1.2fr_0.8fr] gap-10 lg:gap-14 items-center">
          {/* Editorial Quotation Block */}
          <div className="relative space-y-6">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.14em] text-[var(--red)]">
                <Quote className="w-3.5 h-3.5 fill-current" />
                <span>প্রতিষ্ঠাতার বার্তা</span>
              </div>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[var(--ink)]">
                প্রতিষ্ঠাতার <span className="text-[var(--red)]">কথা</span>
              </h2>
            </div>

            <div className="relative pl-0 sm:pl-2">
              <div
                aria-hidden="true"
                className="font-serif text-6xl sm:text-7xl leading-none text-[var(--red)]/25 select-none -mb-5 sm:-mb-6"
              >
                &ldquo;
              </div>

              <blockquote className="relative z-10 text-lg sm:text-xl md:text-[22px] font-medium text-[var(--ink)]/92 leading-[1.7] tracking-[-0.01em]">
                {site.fm}
              </blockquote>

              <div
                aria-hidden="true"
                className="font-serif text-5xl leading-none text-[var(--red)]/20 select-none text-right -mt-3 pr-2"
              >
                &rdquo;
              </div>
            </div>

            <div className="pt-2 flex items-center gap-4">
              <span className="w-10 h-[2px] rounded-full bg-gradient-to-r from-[var(--red)] to-[#ff7a45] shrink-0" />
              <div>
                <div className="font-display font-extrabold text-base sm:text-lg text-[var(--ink)] tracking-tight">
                  {founderName}
                </div>
                <div className="text-xs sm:text-sm font-medium text-[var(--mute)]">
                  {founderRole} · {site.sn || 'LearnBiz'} Academy
                </div>
              </div>
            </div>
          </div>

          {/* Framed Portrait with Subtle Warm Glow & Bottom Signature Bar */}
          <div className="relative mx-auto md:ml-auto w-full max-w-[390px]">
            <div
              aria-hidden="true"
              className="absolute -inset-3 rounded-[28px] bg-gradient-to-br from-[var(--red)]/20 via-transparent to-[#ff7a45]/15 blur-xl -z-10"
            />
            <div className="group relative rounded-3xl overflow-hidden aspect-[10/11] max-h-[440px] w-full shadow-[0_24px_60px_-22px_rgba(0,0,0,0.42)] bg-[#140707]">
              <img
                src={site.fimg || FOUNDER_PORTRAIT_IMG}
                alt={founderName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.03]"
              />
              <div className="absolute inset-x-0 bottom-0 p-5 bg-gradient-to-t from-black/85 via-black/40 to-transparent text-white">
                <div className="font-display font-bold text-base leading-tight">{founderName}</div>
                <div className="text-xs text-white/75 mt-0.5">{founderRole}</div>
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      {/* FAQ Section FIRST */}
      <Reveal>
        <PremiumFAQ items={site.faq} />
      </Reveal>

      {/* Reviews Carousel AFTER FAQ */}
      <Reveal>
        <ReviewSection />
      </Reveal>

      {/* How-To Video Modal */}
      <AnimatePresence>
        {videoModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs grid place-items-center p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) setVideoModalOpen(false);
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.24, ease: PREMIUM_EASE }}
              className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-6 max-w-lg w-full relative shadow-2xl"
            >
              <button
                type="button"
                onClick={() => setVideoModalOpen(false)}
                aria-label="Close"
                className="lb-press absolute right-4 top-4 text-[var(--mute)] hover:text-[var(--ink)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
              <h3 className="text-xl font-bold mb-2">কিভাবে কোর্স শুরু করবেন</h3>
              <p className="text-sm text-[var(--mute)] mb-4">
                আপনার পছন্দের কোর্স বা ই-বুক সিলেক্ট করে bKash, Nagad, Rocket বা কার্ডের মাধ্যমে পেমেন্ট করলে সাথে সাথেই আপনার স্টুডেন্ট ড্যাশবোর্ডে অ্যাক্সেস পাবেন।
              </p>
              <div className="p-4 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-sm space-y-2">
                <div>১. লগইন বাটন থেকে আপনার গুগল অ্যাকাউন্ট দিয়ে সাইন ইন করুন।</div>
                <div>২. পছন্দের প্রোগ্রামে গিয়ে &ldquo;ENROLL&rdquo; বাটনে ক্লিক করুন।</div>
                <div>৩. পেমেন্ট সম্পন্ন করে ড্যাশবোর্ড থেকে শেখা শুরু করুন।</div>
              </div>
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setVideoModalOpen(false);
                    navigate('/courses');
                  }}
                  className="lb-btn-shine px-5 py-2.5 rounded-xl bg-[var(--red)] text-white text-sm font-semibold cursor-pointer"
                >
                  কোর্সগুলো দেখুন
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
