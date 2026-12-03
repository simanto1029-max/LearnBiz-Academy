import React, { useMemo, useState } from 'react';
import { BookOpen, Layers, Play, Search, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { HERO_MENTOR_IMG, FOUNDER_PORTRAIT_IMG } from '../data/defaults';
import { ProductType } from '../types';
import { PremiumFAQ } from './PremiumFAQ';
import { ProductCard } from './ProductCard';
import { ReviewSection } from './ReviewSection';

export const HomePage: React.FC = () => {
  const { site, products, navigate, showToast } = useApp();
  const [activeTab, setActiveTab] = useState<'all' | ProductType>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchCat, setSearchCat] = useState('');
  const [videoModalOpen, setVideoModalOpen] = useState(false);

  const publishedProducts = useMemo(() => products.filter((p) => p.published), [products]);

  const filteredProducts = useMemo(() => {
    if (activeTab === 'all') return publishedProducts;
    return publishedProducts.filter((p) => p.type === activeTab);
  }, [publishedProducts, activeTab]);

  const courseCount = publishedProducts.filter((p) => p.type === 'course' || p.type === 'master').length;
  const resourceCount = publishedProducts.length - courseCount;
  const instructorCount = new Set(publishedProducts.map((p) => p.who.trim()).filter(Boolean)).size;

  const headlineParts = site.h2.trim().split(' ');
  const lastWord = headlineParts.pop() || '';
  const leadWords = headlineParts.join(' ');

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const qs = new URLSearchParams();
    if (searchQuery.trim()) qs.set('q', searchQuery.trim());
    if (searchCat) qs.set('c', searchCat);
    navigate(`#search?${qs.toString()}`);
  };

  const tabs: { key: 'all' | ProductType; label: string }[] = [
    { key: 'all', label: 'সব' },
    { key: 'course', label: 'Courses' },
    { key: 'master', label: 'Masterclass' },
    { key: 'ebook', label: 'eBooks' },
    { key: 'template', label: 'Templates' },
  ];

  return (
    <div>
      {/* Hero Section */}
      <section className="bg-[var(--soft)] border-b border-[var(--line)] relative overflow-hidden">
        <div className="max-w-[1360px] mx-auto px-4 md:px-7 py-8 sm:py-10 md:py-16 grid grid-cols-1 lg:grid-cols-[1.08fr_0.92fr] gap-8 lg:gap-10 items-center relative z-10">
          <div className="min-w-0">
            <h1 className="font-display font-medium text-[clamp(28px,4.5vw,56px)] leading-[1.16] text-[var(--ink)] text-balance">
              {site.h1}
            </h1>
            <h2 className="font-display font-bold text-[clamp(28px,4.5vw,56px)] leading-[1.24] text-[var(--ink)] mt-2 text-balance">
              {leadWords ? `${leadWords} ` : ''}
              <span className="inline-block text-[var(--red)] px-3.5 sm:px-4 py-0.5 border-2 border-dashed border-[var(--red)] rounded-full">
                {lastWord}
              </span>
            </h2>

            <p className="text-[var(--mute)] text-sm sm:text-base md:text-lg max-w-[52ch] mt-4 sm:mt-5 mb-6 sm:mb-7 leading-relaxed">
              {site.hp}
            </p>

            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
              <a
                href="#programs"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('#programs');
                }}
                className="inline-flex items-center justify-center px-5 sm:px-6 py-2.5 sm:py-3 rounded-xl bg-gradient-to-r from-[var(--red)] to-[#ff5c1a] hover:opacity-95 text-white font-semibold text-sm sm:text-base whitespace-nowrap shrink-0 shadow-[0_10px_22px_-8px_rgba(255,59,0,0.55)] transition-all"
              >
                শুরু করুন
              </a>
              <button
                type="button"
                onClick={() => {
                  if (/^https?:\/\//.test(site.howto || '')) {
                    setVideoModalOpen(true);
                  } else {
                    showToast('ভিডিও লিংক এখনো যুক্ত করা হয়নি');
                  }
                }}
                className="inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 sm:py-3 rounded-xl bg-[var(--card)] border border-[var(--line)] hover:border-[var(--red)] text-[var(--ink)] font-semibold text-sm sm:text-base whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <Play className="w-4 h-4 text-[var(--red)] fill-current" />
                <span>ভিডিও দেখুন</span>
              </button>
            </div>

            <form
              onSubmit={handleSearchSubmit}
              className="mt-7 sm:mt-8 bg-[var(--card)] border border-[var(--line)] rounded-2xl shadow-md flex items-center max-w-[620px] overflow-hidden"
            >
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="কোর্স বা eBook এর নাম লিখুন..."
                aria-label="Search courses"
                className="flex-1 min-w-0 px-3.5 sm:px-4 py-3 sm:py-3.5 bg-transparent text-[var(--ink)] text-sm md:text-base border-0 focus:outline-none"
              />
              <select
                value={searchCat}
                onChange={(e) => setSearchCat(e.target.value)}
                aria-label="Category filter"
                className="hidden sm:block border-l border-[var(--line)] px-3 py-2 bg-transparent text-[var(--ink)] text-sm focus:outline-none"
              >
                <option value="">সব ক্যাটাগরি</option>
                <option value="course">Courses</option>
                <option value="master">Masterclass</option>
                <option value="ebook">eBooks</option>
                <option value="template">Templates</option>
              </select>
              <button
                type="submit"
                className="m-1.5 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl bg-[var(--red)] hover:bg-[var(--red-d)] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <Search className="w-4 h-4" />
                <span>Search</span>
              </button>
            </form>
          </div>

          {/* Visual Stage */}
          <div className="relative min-h-[290px] sm:min-h-[340px] md:min-h-[460px] flex items-end justify-center pb-2">
            <div className="relative w-full max-w-[390px] sm:max-w-[410px] aspect-[3/4] rounded-3xl overflow-hidden border-2 border-[var(--line)] bg-[var(--card)] shadow-xl">
              <img
                src={site.himg || HERO_MENTOR_IMG}
                alt="LearnBiz Academy Lead Educator"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-top"
              />
              <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/60 to-transparent pointer-events-none" />
            </div>

            <div className="hidden sm:flex items-center gap-3 absolute top-6 right-0 lg:-right-2 bg-[var(--card)] border border-[var(--line)] rounded-xl px-4 py-3 shadow-lg">
              <div className="w-9 h-9 rounded-lg bg-[var(--soft)] text-[var(--red)] grid place-items-center">
                <BookOpen className="w-5 h-5" />
              </div>
              <div>
                <div className="font-display font-bold text-lg text-[var(--ink)] tabular-nums leading-none">
                  {courseCount}
                </div>
                <div className="text-xs text-[var(--mute)] mt-0.5">Courses</div>
              </div>
            </div>

            <div className="hidden sm:flex items-center gap-3 absolute bottom-20 left-0 lg:-left-3 bg-[var(--card)] border border-[var(--line)] rounded-xl px-4 py-3 shadow-lg">
              <div className="w-9 h-9 rounded-lg bg-[var(--soft)] text-[var(--red)] grid place-items-center">
                <Layers className="w-5 h-5" />
              </div>
              <div>
                <div className="font-display font-bold text-lg text-[var(--ink)] tabular-nums leading-none">
                  {resourceCount}
                </div>
                <div className="text-xs text-[var(--mute)] mt-0.5">eBooks &amp; Templates</div>
              </div>
            </div>

            {instructorCount > 0 && (
              <div className="absolute -bottom-2 right-2 sm:-bottom-3 sm:right-4 lg:right-6 w-24 h-24 sm:w-28 sm:h-28 md:w-32 md:h-32 rounded-full bg-[#111827] text-white grid place-items-center text-center shadow-xl border-4 border-[var(--card)]">
                <div>
                  <div className="font-display font-bold text-xl sm:text-2xl md:text-3xl tabular-nums leading-none">
                    {instructorCount}
                  </div>
                  <div className="text-[10px] sm:text-[11px] tracking-wider uppercase opacity-80 mt-1">
                    Instructor{instructorCount > 1 ? 's' : ''}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Programs Catalog */}
      <section id="programs" className="py-12 md:py-16">
        <div className="max-w-[1360px] mx-auto px-4 md:px-7">
          <div className="text-center mb-6 sm:mb-7">
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold">
              সকল <span className="text-[var(--red)]">প্রোগ্রাম</span>
            </h2>
          </div>

          <div className="flex flex-wrap justify-center gap-1 p-1.5 bg-[var(--card)] border border-[var(--line)] rounded-2xl sm:rounded-full w-fit max-w-full mx-auto mb-8">
            {tabs.map((t) => {
              const active = activeTab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setActiveTab(t.key)}
                  aria-pressed={active}
                  className={`px-3.5 sm:px-4 py-1.5 rounded-xl sm:rounded-full text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active ? 'bg-[var(--red)] text-white' : 'text-[var(--ink)] hover:bg-[var(--bg)]'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          {filteredProducts.length === 0 ? (
            <div className="p-10 rounded-xl border border-dashed border-[var(--line)] bg-[var(--card)] text-center text-[var(--mute)]">
              এই বিভাগে এখনো কিছু যুক্ত হয়নি।
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredProducts.map((item) => (
                <ProductCard key={item.id} product={item} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Founder Section */}
      <section id="founder" className="py-12 md:py-16">
        <div className="max-w-[1360px] mx-auto px-4 md:px-7 grid grid-cols-1 md:grid-cols-[1.2fr_0.8fr] gap-8 items-center">
          <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-7 md:p-10 space-y-4">
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--red)]">
              প্রতিষ্ঠাতার বার্তা
            </span>
            <h2 className="text-2xl md:text-4xl font-bold text-[var(--ink)]">প্রতিষ্ঠাতার কথা</h2>
            <blockquote className="text-base md:text-lg text-[var(--mute)] leading-relaxed pt-2">
              “{site.fm}”
            </blockquote>
            <div className="pt-2 font-semibold text-[var(--ink)]">{site.fn}</div>
          </div>

          <div className="rounded-2xl overflow-hidden border border-[var(--line)] bg-[var(--card)] aspect-[4/5] max-h-[460px] w-full">
            <img
              src={site.fimg || FOUNDER_PORTRAIT_IMG}
              alt={site.fn}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-top"
            />
          </div>
        </div>
      </section>

      {/* Reviews Carousel */}
      <ReviewSection />

      {/* FAQ Section */}
      <PremiumFAQ items={site.faq} />

      {/* How-To Video Modal */}
      {videoModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/65 grid place-items-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setVideoModalOpen(false);
          }}
        >
          <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-6 max-w-lg w-full relative">
            <button
              type="button"
              onClick={() => setVideoModalOpen(false)}
              aria-label="Close"
              className="absolute right-4 top-4 text-[var(--mute)] hover:text-[var(--ink)] cursor-pointer"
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
                className="px-4 py-2 rounded-lg bg-[var(--red)] text-white text-sm font-semibold cursor-pointer"
              >
                কোর্সগুলো দেখুন
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
