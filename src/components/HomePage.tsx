import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Search, X } from 'lucide-react';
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
  const [searchQuery, setSearchQuery] = useState('');
  const [videoModalOpen, setVideoModalOpen] = useState(false);

  const publishedProducts = useMemo(() => products.filter((p) => p.published), [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return publishedProducts.filter((p) => {
      if (activeTab !== 'all' && p.type !== activeTab) return false;
      if (q && !`${p.title} ${p.desc} ${p.who}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [publishedProducts, activeTab, searchQuery]);

  const courseCount = publishedProducts.filter((p) => p.type === 'course' || p.type === 'master').length;
  const resourceCount = publishedProducts.length - courseCount;
  const instructorCount = new Set(publishedProducts.map((p) => p.who.trim()).filter(Boolean)).size;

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
      {/* Cloudhub-Inspired Hero Section */}
      <HeroSection
        courseCount={courseCount}
        resourceCount={resourceCount}
        instructorCount={instructorCount}
        onOpenVideo={handleOpenVideo}
      />

      {/* Programs Catalog */}
      <section id="programs" className="py-12 md:py-16">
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

          <Reveal delay={0.05}>
            <div className="flex flex-col md:flex-row items-center justify-between gap-4 mb-8">
              {/* Animated Segmented Filter Tabs */}
              <div className="flex flex-wrap justify-center gap-1 p-1.5 bg-[var(--card)] border border-[var(--line)] rounded-2xl sm:rounded-full max-w-full shadow-xs">
                {tabs.map((t) => {
                  const active = activeTab === t.key;
                  return (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => setActiveTab(t.key)}
                      aria-pressed={active}
                      className={`relative px-3.5 sm:px-4 py-1.5 rounded-xl sm:rounded-full text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        active ? 'text-white' : 'text-[var(--ink)] hover:text-[var(--red)]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="home-catalog-tab"
                          transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                          className="absolute inset-0 rounded-xl sm:rounded-full bg-[var(--red)] shadow-sm"
                        />
                      )}
                      <span className="relative z-10">{t.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Quick Inline Search */}
              <div className="relative w-full md:w-[300px]">
                <Search className="w-4 h-4 text-[var(--mute)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="কোর্স বা eBook খুঁজুন..."
                  aria-label="Search programs"
                  className="w-full pl-10 pr-4 py-2.5 rounded-full border border-[var(--line)] bg-[var(--card)] text-[var(--ink)] text-sm focus:outline-none focus:border-[var(--red)] transition-colors"
                />
              </div>
            </div>
          </Reveal>

          {filteredProducts.length === 0 ? (
            <div className="p-10 rounded-2xl border border-dashed border-[var(--line)] bg-[var(--card)] text-center text-[var(--mute)]">
              এই বিভাগে কোনো প্রোগ্রাম পাওয়া যায়নি।
            </div>
          ) : (
            <StaggerGrid key={activeTab} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredProducts.map((item) => (
                <StaggerItem key={item.id}>
                  <ProductCard product={item} />
                </StaggerItem>
              ))}
            </StaggerGrid>
          )}
        </div>
      </section>

      {/* Founder Section */}
      <section id="founder" className="py-12 md:py-16">
        <Reveal className="max-w-[1360px] mx-auto px-4 md:px-7 grid grid-cols-1 md:grid-cols-[1.2fr_0.8fr] gap-8 items-stretch">
          <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-7 md:p-10 flex flex-col justify-center space-y-4">
            <span className="text-xs font-bold tracking-wider text-[var(--red)]">প্রতিষ্ঠাতার বার্তা</span>
            <h2 className="text-2xl md:text-4xl font-bold text-[var(--ink)]">প্রতিষ্ঠাতার কথা</h2>
            <blockquote className="text-base md:text-lg text-[var(--mute)] leading-relaxed pt-2">
              “{site.fm}”
            </blockquote>
            <div className="pt-2 font-semibold text-[var(--ink)]">{site.fn}</div>
          </div>

          <div className="group rounded-2xl overflow-hidden border border-[var(--line)] bg-[var(--card)] aspect-[4/5] max-h-[460px] w-full">
            <img
              src={site.fimg || FOUNDER_PORTRAIT_IMG}
              alt={site.fn}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-top transition-transform duration-700 ease-out group-hover:scale-[1.03]"
            />
          </div>
        </Reveal>
      </section>

      {/* Reviews Carousel */}
      <Reveal>
        <ReviewSection />
      </Reveal>

      {/* FAQ Section */}
      <Reveal>
        <PremiumFAQ items={site.faq} />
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
                    navigate('#courses');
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
