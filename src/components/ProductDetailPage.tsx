import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowDown,
  ArrowRight,
  ChevronDown,
  Clock,
  Download,
  FileText,
  Infinity as InfinityIcon,
  Lock,
  Minus,
  Play,
  PlayCircle,
  Plus,
  ShieldCheck,
  Star,
  Users,
  Video,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CourseLesson } from '../types';
import { PREMIUM_EASE, Reveal, StaggerGrid, StaggerItem } from './MotionPrimitives';
import { ProductCard } from './ProductCard';
import { ReviewSection } from './ReviewSection';
import { VideoPlayer } from './VideoPlayer';

interface ProductDetailPageProps {
  id: string;
}

function formatDuration(mins: number): string {
  const m = Number(mins) || 0;
  if (!m) return '';
  const h = Math.floor(m / 60);
  const r = m % 60;
  return `${h ? `${h} ঘণ্টা ` : ''}${r ? `${r} মিনিট` : ''}`.trim();
}

export const ProductDetailPage: React.FC<ProductDetailPageProps> = ({ id }) => {
  const {
    products,
    reviews,
    site,
    user,
    navigate,
    formatPrice,
    getEnrolledCount,
    getUserEnrollment,
    getUserPendingOrder,
    setCheckoutTarget,
    setAuthPromptOpen,
    showToast,
  } = useApp();

  const product = useMemo(() => products.find((p) => p.id === id), [products, id]);
  const [previewLesson, setPreviewLesson] = useState<CourseLesson | null>(null);
  const [imgError, setImgError] = useState(false);
  const [expandedModules, setExpandedModules] = useState<number[]>([]);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  useEffect(() => {
    setImgError(false);
    setPreviewLesson(null);
    setExpandedModules([]);
    setOpenFaqIdx(0);
  }, [id]);

  // Compute item-specific approved review stats
  const { itemRatingAvg, itemReviewCount } = useMemo(() => {
    const itemRevs = reviews.filter((r) => r.status === 'approved' && r.itemId === id);
    if (itemRevs.length === 0) return { itemRatingAvg: '5.0', itemReviewCount: 0 };
    const sum = itemRevs.reduce((acc, r) => acc + (Number(r.rating) || 5), 0);
    return {
      itemRatingAvg: (sum / itemRevs.length).toFixed(1),
      itemReviewCount: itemRevs.length,
    };
  }, [reviews, id]);

  if (!product) {
    return (
      <div className="max-w-[1360px] mx-auto px-4 md:px-7 py-20 text-center">
        <div className="max-w-md mx-auto bg-[var(--card)] border border-[var(--line)] rounded-2xl p-8">
          <h2 className="text-xl font-bold mb-2">প্রোগ্রামটি পাওয়া যায়নি</h2>
          <p className="text-sm text-[var(--mute)] mb-5">সম্ভবত এটি সরানো হয়েছে বা ড্রাফট অবস্থায় আছে।</p>
          <button
            type="button"
            onClick={() => navigate('#courses')}
            className="lb-btn-shine px-5 py-2.5 rounded-lg bg-[var(--red)] text-white text-sm font-semibold cursor-pointer"
          >
            কোর্সগুলোতে ফিরুন
          </button>
        </div>
      </div>
    );
  }

  const isCourse = product.type === 'course' || product.type === 'master';
  const totalLessons = product.modules.reduce((acc, m) => acc + m.lessons.length, 0);
  const totalMinutes = product.modules.reduce(
    (acc, m) => acc + m.lessons.reduce((la, l) => la + (Number(l.duration) || 0), 0),
    0
  );
  const firstPreviewLesson =
    product.modules.flatMap((m) => m.lessons).find((l) => l.preview) ||
    product.modules[0]?.lessons[0] ||
    null;

  const enrolledCount = getEnrolledCount(product.id, product.baseEnrolled);
  const discountPct =
    product.oldPrice && product.oldPrice > product.price
      ? Math.round((1 - product.price / product.oldPrice) * 100)
      : 0;

  const userEnrollment = getUserEnrollment(product.id);
  const pendingOrder = getUserPendingOrder(product.id);

  const sections = product.sections || {};
  const isSectionOn = (key: keyof typeof sections) => sections[key] !== false;

  const related = products
    .filter((p) => p.published && p.type === product.type && p.id !== product.id)
    .slice(0, 3);

  const faqItems = product.faq && product.faq.length > 0 ? product.faq : site.faq.slice(0, 4);

  const toggleModule = (idx: number) => {
    setExpandedModules((prev) => (prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]));
  };

  const handleEnrollClick = () => {
    if (userEnrollment) {
      navigate(`#dashboard?play=${product.id}`);
      return;
    }
    if (!user) {
      setAuthPromptOpen(true);
      showToast('ভর্তি হতে অনুগ্রহ করে লগইন করুন');
      return;
    }
    setCheckoutTarget(product);
  };

  const handleScrollToReviews = () => {
    const el = document.getElementById('reviews');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const reviewValueText =
    itemReviewCount > 0 ? `${itemRatingAvg} (${itemReviewCount}টি রিভিউ)` : '০টি রিভিউ (লিখুন)';

  const specItems: {
    key: string;
    label: string;
    value: string;
    icon: React.ReactNode;
    onClick?: () => void;
  }[] = isCourse
    ? [
        {
          key: 'format',
          label: 'কোর্স ধরন',
          value: product.type === 'master' ? 'মাস্টারক্লাস (রেকর্ডেড)' : 'রেকর্ডেড কোর্স',
          icon: <Video className="w-4 h-4 text-[var(--red)]" />,
        },
        {
          key: 'lessons',
          label: 'মোট ক্লাস',
          value: `${totalLessons}টি লেসন`,
          icon: <PlayCircle className="w-4 h-4 text-[var(--red)]" />,
        },
        {
          key: 'duration',
          label: 'মোট সময়',
          value: formatDuration(totalMinutes) || product.size || '—',
          icon: <Clock className="w-4 h-4 text-[var(--red)]" />,
        },
        {
          key: 'enrolled',
          label: 'ভর্তি হয়েছেন',
          value: `${enrolledCount} জন`,
          icon: <Users className="w-4 h-4 text-[var(--red)]" />,
        },
        {
          key: 'access',
          label: 'অ্যাক্সেস',
          value: 'লাইফটাইম',
          icon: <InfinityIcon className="w-4 h-4 text-[var(--red)]" />,
        },
        {
          key: 'reviews',
          label: 'রিভিউ',
          value: reviewValueText,
          icon: <Star className="w-4 h-4 text-amber-400 fill-amber-400" />,
          onClick: handleScrollToReviews,
        },
      ]
    : [
        {
          key: 'format',
          label: 'ফরম্যাট',
          value: product.type === 'ebook' ? 'PDF / Web Read' : 'ZIP Archive',
          icon: <FileText className="w-4 h-4 text-[var(--red)]" />,
        },
        {
          key: 'size',
          label: 'সাইজ',
          value: product.size || 'ডিজিটাল ফাইল',
          icon: <Download className="w-4 h-4 text-[var(--red)]" />,
        },
        {
          key: 'enrolled',
          label: 'সংগ্রহ করেছেন',
          value: `${enrolledCount} জন`,
          icon: <Users className="w-4 h-4 text-[var(--red)]" />,
        },
        {
          key: 'access',
          label: 'অ্যাক্সেস',
          value: 'তাৎক্ষণিক ডাউনলোড',
          icon: <InfinityIcon className="w-4 h-4 text-[var(--red)]" />,
        },
        {
          key: 'reviews',
          label: 'রিভিউ',
          value: reviewValueText,
          icon: <Star className="w-4 h-4 text-amber-400 fill-amber-400" />,
          onClick: handleScrollToReviews,
        },
      ];

  return (
    <div>
      {/* Main PDP Grid: Mobile stacks Title+Cover -> Curriculum -> Price Card -> Normal FAQ; Desktop splits Left (Cover/Curriculum/FAQ) | Right Sticky (Price Card) */}
      <div className="max-w-[1360px] mx-auto px-4 md:px-7 py-6 sm:py-8 md:py-10 grid grid-cols-1 lg:grid-cols-[1fr_390px] gap-7 lg:gap-9 items-start">
        {/* 1. Hero Title ONLY + Showcase Cover */}
        <div className="space-y-4 min-w-0 lg:col-start-1 lg:row-start-1">
          <h1 className="text-2xl sm:text-3xl md:text-[38px] font-extrabold text-[var(--ink)] leading-[1.2] tracking-tight text-balance">
            {product.title}
          </h1>

          {/* High-Impact Media Frame */}
          <div className="relative rounded-2xl overflow-hidden border border-[var(--line)] aspect-video bg-neutral-900 shadow-sm group">
            {!imgError && product.img ? (
              <img
                src={product.img}
                alt={product.title}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.02]"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-[#ff3b00] to-[#111827] p-6 sm:p-8 flex items-end">
                <span className="text-white font-display font-bold text-xl sm:text-2xl">{product.title}</span>
              </div>
            )}

            <div className="absolute inset-x-0 bottom-0 p-3.5 sm:p-5 bg-gradient-to-t from-black/85 via-black/40 to-transparent flex flex-wrap items-center justify-between gap-2.5">
              <div className="text-white text-xs sm:text-sm font-medium opacity-95">
                {isCourse
                  ? 'সকল ডিভাইস থেকে HD রেকর্ডেড ক্লাস ও লাইফটাইম অ্যাক্সেস'
                  : 'তাৎক্ষণিক ডাউনলোড ও অনলাইন রিডিং সুবিধা'}
              </div>

              {isCourse && firstPreviewLesson && (
                <button
                  type="button"
                  onClick={() => setPreviewLesson(firstPreviewLesson)}
                  className="lb-press inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl bg-white text-[#111827] hover:bg-[var(--red)] hover:text-white text-xs font-bold transition-colors cursor-pointer shrink-0 shadow-md"
                >
                  <PlayCircle className="w-4 h-4" />
                  <span>ফ্রি প্রিভিউ দেখুন</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* 2. Digital File Delivery & Premium Course Curriculum Details */}
        {(!isCourse || (product.modules.length > 0 && isSectionOn('cur'))) && (
          <Reveal className="space-y-8 min-w-0 lg:col-start-1 lg:row-start-2">
            {/* Digital File Delivery Showcase for eBooks / Templates */}
            {!isCourse && (
              <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-xl bg-[var(--soft)] text-[var(--red)] grid place-items-center shrink-0">
                    <FileText className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-[var(--red)]">
                      ডিজিটাল ফাইল ডেলিভারি
                    </div>
                    <h3 className="font-bold text-lg text-[var(--ink)] mt-0.5">
                      {product.fileName || (product.type === 'ebook' ? 'High-Resolution PDF Edition' : 'Editable Template Archive')}
                    </h3>
                    <p className="text-xs sm:text-sm text-[var(--mute)] mt-1">
                      এনরোলমেন্ট সম্পন্ন হলেই স্টুডেন্ট ড্যাশবোর্ড থেকে সরাসরি ডাউনলোড ও অনলাইনে পড়তে পারবেন।
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleEnrollClick}
                  className="lb-press inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--line)] hover:border-[var(--red)] text-xs font-bold text-[var(--ink)] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <Download className="w-4 h-4 text-[var(--red)]" />
                  <span>{userEnrollment ? 'ড্যাশবোর্ডে ডাউনলোড করুন' : 'সংগ্রহ করুন'}</span>
                </button>
              </div>
            )}

            {/* Clean Screenshot-Matched Course Curriculum (All Collapsed Initially, Centered Title Only) */}
            {product.modules.length > 0 && isSectionOn('cur') && (
              <div className="space-y-5">
                <h2 className="text-2xl sm:text-3xl font-extrabold text-center text-[var(--ink)]">
                  কোর্স কারিকুলাম
                </h2>

                <div className="space-y-3">
                  {product.modules.map((mod, mIdx) => {
                    const isOpen = expandedModules.includes(mIdx);
                    const modMinutes = mod.lessons.reduce((acc, l) => acc + (Number(l.duration) || 0), 0);
                    const badgePalette =
                      mIdx % 3 === 0
                        ? 'bg-blue-50 text-blue-600 border-blue-200/80 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800/60'
                        : mIdx % 3 === 1
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60'
                          : 'bg-sky-50 text-sky-700 border-sky-200/80 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800/60';

                    return (
                      <div
                        key={mIdx}
                        className={`rounded-2xl border bg-[var(--card)] overflow-hidden transition-all duration-200 ${
                          isOpen
                            ? 'border-[var(--red)]/40 shadow-[0_14px_32px_-20px_rgba(255,59,0,0.18)]'
                            : 'border-[var(--line)] hover:border-[var(--red)]/30 shadow-[0_4px_14px_-10px_rgba(15,23,42,0.08)]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => toggleModule(mIdx)}
                          aria-expanded={isOpen}
                          className="w-full flex items-center justify-between gap-3 px-4 sm:px-5 py-4 cursor-pointer text-left hover:bg-[var(--bg)]/45 transition-colors"
                        >
                          <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
                            <span
                              className={`w-11 h-11 rounded-xl grid place-items-center font-display font-extrabold text-sm shrink-0 tabular-nums transition-colors ${
                                isOpen
                                  ? 'bg-[var(--red)] text-white shadow-[0_8px_18px_-6px_rgba(255,59,0,0.5)]'
                                  : 'bg-[#fff0ed] dark:bg-[var(--soft)] text-[var(--red)]'
                              }`}
                            >
                              {String(mIdx + 1).padStart(2, '0')}
                            </span>

                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-bold text-[15px] sm:text-base text-[var(--ink)] leading-snug">
                                  {mod.title}
                                </span>
                                {mod.badge && (
                                  <span
                                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[10px] font-extrabold uppercase tracking-wider leading-none ${badgePalette}`}
                                  >
                                    {mod.badge}
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-3.5 text-xs text-[var(--mute)] tabular-nums">
                                <span className="inline-flex items-center gap-1">
                                  <PlayCircle className="w-3.5 h-3.5 opacity-80 shrink-0" />
                                  <span>{mod.lessons.length} lessons</span>
                                </span>
                                {modMinutes > 0 && (
                                  <span className="inline-flex items-center gap-1">
                                    <Clock className="w-3.5 h-3.5 opacity-80 shrink-0" />
                                    <span>{formatDuration(modMinutes)}</span>
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <ChevronDown
                            className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                              isOpen ? 'rotate-180 text-[var(--red)]' : 'text-[var(--mute)]'
                            }`}
                          />
                        </button>

                        <AnimatePresence initial={false}>
                          {isOpen && (
                            <motion.div
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: 'auto' }}
                              exit={{ opacity: 0, height: 0 }}
                              transition={{ duration: 0.24, ease: PREMIUM_EASE }}
                              className="overflow-hidden"
                            >
                              <ul className="border-t border-[var(--line)] bg-[var(--bg)]/40 divide-y divide-[var(--line)]">
                                {mod.lessons.map((lesson, lIdx) => {
                                  const canPlay = Boolean(userEnrollment) || Boolean(lesson.preview) || (mIdx === 0 && lIdx === 0);
                                  return (
                                    <li
                                      key={lesson.id || lIdx}
                                      className="px-4 sm:px-6 py-3.5 sm:py-4 flex items-start sm:items-center justify-between gap-3.5 hover:bg-[var(--card)]/70 transition-colors"
                                    >
                                      <div className="flex items-start gap-3 min-w-0">
                                        <span
                                          className={`mt-0.5 w-8 h-8 rounded-full grid place-items-center shrink-0 ${
                                            canPlay
                                              ? 'bg-[var(--soft)] text-[var(--red)]'
                                              : 'bg-[var(--card)] border border-[var(--line)] text-[var(--mute)]'
                                          }`}
                                        >
                                          {canPlay ? <Play className="w-3.5 h-3.5 fill-current ml-0.5" /> : <Lock className="w-3.5 h-3.5" />}
                                        </span>

                                        <div className="min-w-0 space-y-1">
                                          <div className="flex items-center flex-wrap gap-2">
                                            <span className="font-semibold text-sm sm:text-[15px] text-[var(--ink)] leading-snug break-words">
                                              {mIdx + 1}.{lIdx + 1} — {lesson.title}
                                            </span>
                                            {!userEnrollment && canPlay && (
                                              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                                                Free Preview
                                              </span>
                                            )}
                                          </div>
                                          {lesson.summary && (
                                            <p className="text-xs sm:text-[13px] text-[var(--mute)] leading-relaxed">
                                              {lesson.summary}
                                            </p>
                                          )}
                                        </div>
                                      </div>

                                      <div className="flex items-center gap-2.5 shrink-0 tabular-nums pt-0.5 sm:pt-0">
                                        {lesson.duration > 0 && (
                                          <span className="hidden sm:inline-flex items-center gap-1 text-xs text-[var(--mute)]">
                                            <Clock className="w-3.5 h-3.5 opacity-75" />
                                            <span>{formatDuration(lesson.duration)}</span>
                                          </span>
                                        )}
                                        {canPlay && (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              if (userEnrollment) {
                                                navigate(`#dashboard?play=${product.id}`);
                                              } else {
                                                setPreviewLesson(lesson);
                                              }
                                            }}
                                            className="lb-press px-3 py-1.5 rounded-lg bg-[var(--soft)] text-xs font-bold text-[var(--red)] hover:bg-[var(--red)] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                                          >
                                            {userEnrollment ? 'দেখুন' : 'প্রিভিউ'}
                                          </button>
                                        )}
                                      </div>
                                    </li>
                                  );
                                })}
                              </ul>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </Reveal>
        )}

        {/* 3. Sticky Checkout Card (Appears right below Curriculum on Mobile) */}
        <aside className="lg:col-start-2 lg:row-start-1 lg:row-span-3 lg:sticky lg:top-24">
          <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-5 sm:p-6 space-y-5 shadow-[0_18px_40px_-24px_rgba(15,23,42,0.18)]">
            {/* Premium Spec Rows with Icons at Top */}
            <div className="divide-y divide-[var(--line)] text-sm">
              {specItems.map((item) =>
                item.onClick ? (
                  <button
                    key={item.key}
                    type="button"
                    onClick={item.onClick}
                    className="group w-full py-2.5 px-2 -mx-2 rounded-xl flex items-center justify-between gap-3 hover:bg-[var(--soft)]/60 transition-colors cursor-pointer text-left"
                  >
                    <span className="flex items-center gap-2.5 text-[var(--mute)] group-hover:text-[var(--ink)] transition-colors">
                      <span className="w-8 h-8 rounded-lg bg-[var(--soft)] grid place-items-center shrink-0">
                        {item.icon}
                      </span>
                      <span className="font-medium">{item.label}</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--red)] tabular-nums">
                      <span className="group-hover:underline underline-offset-4">{item.value}</span>
                      <ArrowDown className="w-3.5 h-3.5 transition-transform group-hover:translate-y-0.5" />
                    </span>
                  </button>
                ) : (
                  <div key={item.key} className="py-2.5 flex items-center justify-between gap-3">
                    <span className="flex items-center gap-2.5 text-[var(--mute)]">
                      <span className="w-8 h-8 rounded-lg bg-[var(--soft)] grid place-items-center shrink-0">
                        {item.icon}
                      </span>
                      <span className="font-medium">{item.label}</span>
                    </span>
                    <span className="font-semibold text-[var(--ink)] tabular-nums text-right">{item.value}</span>
                  </div>
                )
              )}
            </div>

            {/* Price & Enroll CTA at Bottom */}
            <div className="pt-4 border-t border-[var(--line)]">
              <div className="flex items-baseline gap-2.5 flex-wrap tabular-nums">
                <span className="font-display font-bold text-3xl text-[var(--red)]">{formatPrice(product.price)}</span>
                {product.oldPrice && product.oldPrice > product.price && (
                  <s className="text-base text-[var(--mute)]">{formatPrice(product.oldPrice)}</s>
                )}
                {discountPct > 0 && (
                  <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                    {discountPct}% ছাড়
                  </span>
                )}
              </div>

              {userEnrollment ? (
                <button
                  type="button"
                  onClick={handleEnrollClick}
                  className="lb-btn-shine mt-4 w-full py-3.5 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-base inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>ড্যাশবোর্ডে শিখুন ({userEnrollment.progressPct}%)</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : pendingOrder ? (
                <button
                  type="button"
                  onClick={() => navigate('#dashboard?tab=orders')}
                  className="lb-btn-shine mt-4 w-full py-3.5 px-5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-base inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>পেমেন্ট যাচাই অপেক্ষমাণ</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleEnrollClick}
                  className="lb-btn-shine mt-4 w-full py-3.5 px-5 rounded-xl bg-gradient-to-r from-[var(--red)] to-[#ff5c1a] text-white font-bold text-base tracking-wide inline-flex items-center justify-center gap-2 shadow-[0_14px_28px_-10px_rgba(255,59,0,0.6)] cursor-pointer"
                >
                  <span>{isCourse ? 'এখনই ভর্তি হন (ENROLL)' : 'এখনই সংগ্রহ করুন'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}

              <div className="mt-2.5 flex items-center justify-center gap-1.5 text-xs text-[var(--mute)]">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>নিরাপদ পেমেন্ট গেটওয়ে — সাথে সাথেই অ্যাক্সেস</span>
              </div>
            </div>
          </div>
        </aside>

        {/* 4. Premium Product FAQ (Centered "FAQ" Heading Only) */}
        {faqItems.length > 0 && isSectionOn('faq') && (
          <Reveal className="min-w-0 lg:col-start-1 lg:row-start-3 space-y-5 pt-2">
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-center text-[var(--ink)]">
              FAQ
            </h2>

            <div className="space-y-3">
              {faqItems.map((item, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div
                    key={idx}
                    className={`rounded-2xl border transition-all duration-200 ${
                      isOpen
                        ? 'bg-[var(--card)] border-[var(--red)]/40 shadow-[0_16px_36px_-22px_rgba(255,59,0,0.22)]'
                        : 'bg-[var(--card)] border-[var(--line)] hover:border-[var(--red)]/30 shadow-[0_4px_14px_-10px_rgba(15,23,42,0.06)]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="w-full px-4 py-3.5 sm:px-5 sm:py-4 flex items-center justify-between gap-3 sm:gap-4 text-left cursor-pointer active:scale-[0.995] transition-transform"
                    >
                      <div className="flex items-center gap-3 sm:gap-3.5 min-w-0">
                        <span
                          className={`w-9 h-9 rounded-xl grid place-items-center font-display font-bold text-xs shrink-0 tabular-nums transition-colors duration-200 ${
                            isOpen
                              ? 'bg-gradient-to-br from-[var(--red)] to-[#ff5c1a] text-white shadow-[0_8px_18px_-6px_rgba(255,59,0,0.5)]'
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
                          <div className="px-4 pb-4 sm:px-5 sm:pb-5 sm:pl-[68px] text-sm text-[var(--mute)] leading-relaxed">
                            {item.a}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          </Reveal>
        )}
      </div>

      {/* Product Reviews */}
      {isSectionOn('fb') && (
        <Reveal>
          <ReviewSection filterItemId={product.id} headingNoun={isCourse ? 'কোর্সের' : 'প্রোডাক্টের'} />
        </Reveal>
      )}

      {/* Related Products */}
      {isSectionOn('rel') && related.length > 0 && (
        <div className="max-w-[1360px] mx-auto px-4 md:px-7 py-10">
          <section>
            <Reveal>
              <h2 className="text-2xl md:text-3xl font-bold text-center mb-8">
                সম্পর্কিত <span className="text-[var(--red)]">প্রোগ্রাম</span>
              </h2>
            </Reveal>
            <StaggerGrid className="flex flex-wrap justify-center gap-6">
              {related.map((r) => (
                <StaggerItem
                  key={r.id}
                  className="w-full sm:w-[calc(50%-12px)] lg:w-[calc(33.333%-16px)] max-w-[420px]"
                >
                  <ProductCard product={r} />
                </StaggerItem>
              ))}
            </StaggerGrid>
          </section>
        </div>
      )}

      {/* Free Preview Lesson Modal */}
      <AnimatePresence>
        {previewLesson && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs grid place-items-center p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) setPreviewLesson(null);
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.24, ease: PREMIUM_EASE }}
              className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-5 sm:p-6 max-w-2xl w-full relative space-y-4 max-h-[92vh] overflow-y-auto shadow-2xl"
            >
              <button
                type="button"
                onClick={() => setPreviewLesson(null)}
                aria-label="Close"
                className="lb-press absolute right-4 top-4 text-[var(--mute)] hover:text-[var(--ink)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
              <div className="text-xs font-bold uppercase tracking-wider text-emerald-600">ফ্রি প্রিভিউ লেসন</div>
              <h3 className="text-lg sm:text-xl font-bold text-[var(--ink)] pr-8">{previewLesson.title}</h3>
              <div className="rounded-xl overflow-hidden border border-[var(--line)]">
                <VideoPlayer
                  videoUrl={previewLesson.videoUrl}
                  title={previewLesson.title}
                  summary={previewLesson.summary}
                  duration={previewLesson.duration}
                  courseTitle={product.title}
                />
              </div>
              <div className="flex flex-wrap justify-end gap-2.5 sm:gap-3">
                <button
                  type="button"
                  onClick={() => setPreviewLesson(null)}
                  className="lb-press px-4 py-2 rounded-lg border border-[var(--line)] text-sm font-medium cursor-pointer"
                >
                  বন্ধ করুন
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPreviewLesson(null);
                    handleEnrollClick();
                  }}
                  className="lb-btn-shine px-5 py-2 rounded-lg bg-[var(--red)] text-white text-sm font-semibold cursor-pointer"
                >
                  সম্পূর্ণ কোর্সে ভর্তি হন
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
