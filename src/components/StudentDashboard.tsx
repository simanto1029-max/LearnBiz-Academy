import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FileText,
  GraduationCap,
  HelpCircle,
  LayoutDashboard,
  Lock,
  LogOut,
  Mail,
  Menu,
  MessageSquare,
  Moon,
  Phone,
  Play,
  PlayCircle,
  Receipt,
  Search,
  Send,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Star,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BRAND_LOGO_IMG } from '../data/defaults';
import { CourseLesson, Enrollment, Order, Product } from '../types';
import {
  buildProtectedPdfPreviewUrl,
  formatStudentWatermarkId,
  getDigitalFileUrls,
  isFirestoreFileUrl,
  resolveFirestoreFileObjectUrl,
  triggerDigitalDownload,
} from '../utils/media';
import {
  getCheckoutUrl,
  getProductUrl,
  getStudentDashboardUrl,
  resolveLessonByParam,
  resolveProductByParam,
  StudentWorkspaceTab,
} from '../utils/routing';
import { PREMIUM_EASE } from './MotionPrimitives';
import { VideoPlayer } from './VideoPlayer';
import { ProfileSettingsPanel } from './ProfileSettingsPanel';

interface StudentDashboardProps {
  initialTab?: 'learning' | 'orders' | 'reviews' | 'profile';
  initialSubTab?: StudentWorkspaceTab;
  initialPlayId?: string;
  initialLessonParam?: string;
}

function mapRouteTab(t?: 'learning' | 'orders' | 'reviews' | 'profile'): StudentWorkspaceTab {
  if (t === 'orders') return 'orders';
  if (t === 'reviews') return 'reviews';
  if (t === 'profile') return 'profile';
  return 'overview';
}

export const StudentDashboard: React.FC<StudentDashboardProps> = ({
  initialTab = 'learning',
  initialSubTab,
  initialPlayId,
  initialLessonParam,
}) => {
  const {
    user,
    profile,
    isAdmin,
    authReady,
    theme,
    toggleTheme,
    products,
    enrollments,
    orders,
    reviews,
    site,
    formatPrice,
    toggleLessonComplete,
    markLessonCompleted,
    submitReview,
    navigate,
    loginWithGoogle,
    setAuthPromptOpen,
    logout,
    showToast,
    fetchCourseVideoMap,
  } = useApp();

  const initialResolvedPlay = useMemo(
    () => (initialPlayId ? resolveProductByParam(initialPlayId, products) : undefined),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const [tab, setTab] = useState<StudentWorkspaceTab>(() => {
    if (initialSubTab) return initialSubTab;
    if (initialResolvedPlay) {
      if (initialResolvedPlay.type === 'ebook') return 'ebooks';
      if (initialResolvedPlay.type === 'template') return 'shop';
      return 'courses';
    }
    if (initialPlayId) return 'courses';
    return mapRouteTab(initialTab);
  });
  const [activeCourseId, setActiveCourseId] = useState<string | null>(
    initialResolvedPlay?.id || initialPlayId || null
  );
  const [activeLesson, setActiveLesson] = useState<CourseLesson | null>(null);
  const [vaultVideoMap, setVaultVideoMap] = useState<Record<string, string>>({});
  const [loadingCourseVideos, setLoadingCourseVideos] = useState(false);
  const [authorizedLessonVideo, setAuthorizedLessonVideo] = useState<{
    lessonId: string;
    videoSource: string;
    studentName?: string;
    studentId?: string;
  } | null>(null);
  const [courseFilter, setCourseFilter] = useState<'all' | 'active' | 'completed'>('all');
  const [orderFilter, setOrderFilter] = useState<'all' | 'paid' | 'pending' | 'other'>('all');
  const [globalSearch, setGlobalSearch] = useState('');
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);
  const [certificateProd, setCertificateProd] = useState<Product | null>(null);
  const [showPdfReader, setShowPdfReader] = useState(() => {
    if (!initialResolvedPlay) return false;
    const isVid = initialResolvedPlay.type === 'course' || initialResolvedPlay.type === 'master';
    return !isVid && (initialResolvedPlay.allowDownload === false || initialResolvedPlay.allowOnlineRead === true);
  });
  const [inlineReaderId, setInlineReaderId] = useState<string | null>(null);
  const [resolvedCloudFiles, setResolvedCloudFiles] = useState<
    Record<string, { objectUrl: string; mimeType: string; fileName: string }>
  >({});
  const [loadingCloudKey, setLoadingCloudKey] = useState<string | null>(null);
  const [headerImgBroken, setHeaderImgBroken] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [expandedModules, setExpandedModules] = useState<Record<number, boolean>>({ 0: true });

  // Review composer state
  const [reviewItemId, setReviewItemId] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewText, setReviewText] = useState('');
  const [reviewBusy, setReviewBusy] = useState(false);

  // Support FAQ accordion
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  const headerPhotoUrl = profile?.photoURL ?? user?.photoURL ?? '';
  const headerDisplayName = profile?.displayName || user?.displayName || 'Student';
  const brandBase = (site.sn || 'LearnBiz').trim();

  useEffect(() => {
    setHeaderImgBroken(false);
  }, [headerPhotoUrl]);

  useEffect(() => {
    if (initialPlayId) {
      const target = resolveProductByParam(initialPlayId, products);
      if (target) {
        setActiveCourseId(target.id);
        const targetTab: StudentWorkspaceTab =
          target.type === 'ebook' ? 'ebooks' : target.type === 'template' ? 'shop' : 'courses';
        setTab(targetTab);
        const isVid = target.type === 'course' || target.type === 'master';
        if (!isVid) {
          setShowPdfReader(target.allowDownload === false || target.allowOnlineRead === true);
        }
        if (initialLessonParam) {
          const allLessons = target.modules.flatMap((m) => m.lessons);
          const matchedLesson = resolveLessonByParam(initialLessonParam, allLessons);
          if (matchedLesson) setActiveLesson(matchedLesson);
        }
      } else {
        setActiveCourseId(initialPlayId);
        if (initialSubTab) setTab(initialSubTab);
      }
    } else {
      setActiveCourseId(null);
      setActiveLesson(null);
      setShowPdfReader(false);
      setTab(initialSubTab || mapRouteTab(initialTab));
    }
  }, [initialTab, initialSubTab, initialPlayId, initialLessonParam, products]);

  const myEnrollments = useMemo(
    () => (user ? enrollments.filter((e) => e.userId === user.uid && e.status === 'active') : []),
    [user, enrollments]
  );

  const enrolledPairs = useMemo(() => {
    return myEnrollments
      .map((enr) => {
        const prod = products.find((p) => p.id === enr.itemId);
        return prod ? { enr, prod } : null;
      })
      .filter((x): x is { enr: Enrollment; prod: Product } => x !== null);
  }, [myEnrollments, products]);

  const videoCoursePairs = useMemo(
    () => enrolledPairs.filter(({ prod }) => prod.type === 'course' || prod.type === 'master'),
    [enrolledPairs]
  );

  const ebookPairs = useMemo(
    () => enrolledPairs.filter(({ prod }) => prod.type === 'ebook'),
    [enrolledPairs]
  );

  const shopPairs = useMemo(
    () => enrolledPairs.filter(({ prod }) => prod.type === 'template'),
    [enrolledPairs]
  );

  const completedCourses = useMemo(
    () => videoCoursePairs.filter(({ enr }) => enr.progressPct >= 100),
    [videoCoursePairs]
  );

  const myOrders = useMemo(
    () => (user ? orders.filter((o) => o.userId === user.uid).sort((a, b) => b.createdAtMs - a.createdAtMs) : []),
    [user, orders]
  );

  const myReviews = useMemo(
    () => (user ? reviews.filter((r) => r.userId === user.uid) : []),
    [user, reviews]
  );

  const totalCompletedLessons = useMemo(
    () => myEnrollments.reduce((acc, e) => acc + e.completedLessons.length, 0),
    [myEnrollments]
  );

  const totalCourseLessons = useMemo(
    () => videoCoursePairs.reduce((acc, { prod }) => acc + prod.modules.reduce((mAcc, m) => mAcc + m.lessons.length, 0), 0),
    [videoCoursePairs]
  );

  const avgProgress = useMemo(() => {
    if (videoCoursePairs.length === 0) return 0;
    const sum = videoCoursePairs.reduce((acc, { enr }) => acc + enr.progressPct, 0);
    return Math.round(sum / videoCoursePairs.length);
  }, [videoCoursePairs]);

  const pendingCount = useMemo(() => myOrders.filter((o) => o.status === 'pending').length, [myOrders]);

  const continuePair = useMemo(() => {
    if (videoCoursePairs.length === 0) return null;
    return videoCoursePairs.find(({ enr }) => enr.progressPct < 100) || videoCoursePairs[0];
  }, [videoCoursePairs]);

  useEffect(() => {
    if (!reviewItemId && enrolledPairs.length > 0) {
      setReviewItemId(enrolledPairs[0].prod.id);
    }
  }, [enrolledPairs, reviewItemId]);

  const activePair = useMemo(() => {
    if (!activeCourseId) return null;
    const enr = myEnrollments.find((e) => e.itemId === activeCourseId);
    const prod = products.find((p) => p.id === activeCourseId);
    if (!enr || !prod) return null;
    return { enr, prod };
  }, [activeCourseId, myEnrollments, products]);

  const unpurchasedPlayProd = useMemo(() => {
    if (!activeCourseId || activePair) return null;
    return products.find((p) => p.id === activeCourseId) || null;
  }, [activeCourseId, activePair, products]);

  const handleSwitchTab = (nextTab: StudentWorkspaceTab) => {
    setTab(nextTab);
    setActiveCourseId(null);
    setActiveLesson(null);
    setShowPdfReader(false);
    setInlineReaderId(null);
    setMobileMenuOpen(false);
    navigate(getStudentDashboardUrl({ tab: nextTab, allProducts: products }));
  };

  const handleOpenEnrolledProduct = (prod: Product, lesson?: CourseLesson) => {
    const isCourse = prod.type === 'course' || prod.type === 'master';
    const targetTab: StudentWorkspaceTab = isCourse
      ? 'courses'
      : prod.type === 'ebook'
        ? 'ebooks'
        : 'shop';
    const canReadOnline = !isCourse && (prod.allowDownload === false || prod.allowOnlineRead === true);
    setActiveCourseId(prod.id);
    setActiveLesson(lesson || null);
    setShowPdfReader(canReadOnline);
    setInlineReaderId(null);
    setTab(targetTab);
    setMobileMenuOpen(false);
    navigate(
      getStudentDashboardUrl({
        tab: targetTab,
        product: prod,
        lesson: lesson || null,
        allProducts: products,
      })
    );
  };

  const handleSelectLesson = (lesson: CourseLesson) => {
    setActiveLesson(lesson);
    if (activePair) {
      navigate(
        getStudentDashboardUrl({
          tab: 'courses',
          product: activePair.prod,
          lesson,
          allProducts: products,
        }),
        { scroll: false }
      );
    }
  };

  // Select requested URL lesson or next unfinished lesson automatically when opening a course
  useEffect(() => {
    if (!activePair) {
      setActiveLesson(null);
      return;
    }
    const allLessons = activePair.prod.modules.flatMap((m) => m.lessons);
    if (allLessons.length === 0) return;

    if (initialLessonParam) {
      const matched = resolveLessonByParam(initialLessonParam, allLessons);
      if (matched) {
        if (activeLesson?.id !== matched.id) {
          setActiveLesson(matched);
        }
        return;
      }
    }

    if (!activeLesson || !allLessons.some((l) => l.id === activeLesson.id)) {
      const nextUnfinished = allLessons.find((l) => !activePair.enr.completedLessons.includes(l.id)) || allLessons[0];
      setActiveLesson(nextUnfinished);
      if (nextUnfinished && (activePair.prod.type === 'course' || activePair.prod.type === 'master')) {
        navigate(
          getStudentDashboardUrl({
            tab: 'courses',
            product: activePair.prod,
            lesson: nextUnfinished,
            allProducts: products,
          }),
          { replace: true, scroll: false }
        );
      }
    }
  }, [activePair, activeLesson, initialLessonParam, navigate, products]);

  // Reset accordion expansion when switching courses: keep active module open, collapse the rest
  useEffect(() => {
    if (!activePair) return;
    const targetLesson =
      activeLesson ||
      activePair.prod.modules.flatMap((m) => m.lessons).find((l) => !activePair.enr.completedLessons.includes(l.id)) ||
      activePair.prod.modules[0]?.lessons[0];
    const activeModIdx = targetLesson
      ? activePair.prod.modules.findIndex((m) => m.lessons.some((l) => l.id === targetLesson.id))
      : 0;
    const initialMap: Record<number, boolean> = {};
    activePair.prod.modules.forEach((_, idx) => {
      initialMap[idx] = idx === (activeModIdx >= 0 ? activeModIdx : 0);
    });
    setExpandedModules(initialMap);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePair?.prod.id]);

  // Auto-open the module containing activeLesson when stepping via Next/Prev lesson buttons
  useEffect(() => {
    if (!activePair || !activeLesson) return;
    const modIdx = activePair.prod.modules.findIndex((m) => m.lessons.some((l) => l.id === activeLesson.id));
    if (modIdx >= 0) {
      setExpandedModules((prev) => (prev[modIdx] ? prev : { ...prev, [modIdx]: true }));
    }
  }, [activePair, activeLesson]);

  // Load protected YouTube Unlisted video vault once login & active enrollment are verified
  useEffect(() => {
    if (!user || !activePair || activePair.enr.status !== 'active') {
      setVaultVideoMap({});
      setLoadingCourseVideos(false);
      return;
    }
    let cancelled = false;
    setLoadingCourseVideos(true);
    fetchCourseVideoMap(activePair.prod.id)
      .then((map) => {
        if (!cancelled) setVaultVideoMap(map || {});
      })
      .finally(() => {
        if (!cancelled) setLoadingCourseVideos(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user, activePair, fetchCourseVideoMap]);

  // Verify playback authorization on backend endpoint for active lesson
  useEffect(() => {
    if (!user || !activePair || activePair.enr.status !== 'active' || !activeLesson) {
      setAuthorizedLessonVideo(null);
      return;
    }
    let cancelled = false;
    const targetCourseId = activePair.prod.id;
    const targetLessonId = activeLesson.id;

    user
      .getIdToken()
      .then((token) =>
        fetch('/api/video/authorize', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ productId: targetCourseId, lessonId: targetLessonId }),
        })
      )
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as {
          authorized?: boolean;
          videoSource?: string;
          studentName?: string;
          studentId?: string;
        };
      })
      .then((data) => {
        if (cancelled || !data?.authorized) return;
        setAuthorizedLessonVideo({
          lessonId: targetLessonId,
          videoSource: data.videoSource || '',
          studentName: data.studentName,
          studentId: data.studentId,
        });
      })
      .catch(() => {
        // Firestore rule-verified courseVideos vault remains active
      });

    return () => {
      cancelled = true;
    };
  }, [user, activePair, activeLesson]);

  // Instant workspace search across enrolled courses, lessons & orders
  const searchResults = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return [];
    const results: { kind: string; label: string; action: () => void }[] = [];

    enrolledPairs.forEach(({ prod }) => {
      if (prod.title.toLowerCase().includes(q)) {
        results.push({
          kind: prod.type === 'ebook' ? 'eBook' : prod.type === 'template' ? 'Shop' : 'Course',
          label: prod.title,
          action: () => {
            handleOpenEnrolledProduct(prod);
            setGlobalSearch('');
          },
        });
      }
      if (prod.type === 'course' || prod.type === 'master') {
        prod.modules.forEach((m) => {
          m.lessons.forEach((l) => {
            if (l.title.toLowerCase().includes(q)) {
              results.push({
                kind: 'Lesson',
                label: `${prod.title} · ${l.title}`,
                action: () => {
                  handleOpenEnrolledProduct(prod, l);
                  setGlobalSearch('');
                },
              });
            }
          });
        });
      }
    });

    myOrders.forEach((o) => {
      if (`${o.id} ${o.itemTitle} ${o.trxId || ''}`.toLowerCase().includes(q)) {
        results.push({
          kind: 'Order',
          label: `${o.id} · ${o.itemTitle}`,
          action: () => {
            handleSwitchTab('orders');
            setReceiptOrder(o);
            setGlobalSearch('');
          },
        });
      }
    });

    return results.slice(0, 8);
  }, [globalSearch, enrolledPairs, myOrders, products]);

  const filteredCoursePairs = useMemo(() => {
    return videoCoursePairs.filter(({ enr }) => {
      if (courseFilter === 'active') return enr.progressPct < 100;
      if (courseFilter === 'completed') return enr.progressPct >= 100;
      return true;
    });
  }, [videoCoursePairs, courseFilter]);

  const filteredOrders = useMemo(() => {
    return myOrders.filter((o) => {
      if (orderFilter === 'paid') return o.status === 'paid';
      if (orderFilter === 'pending') return o.status === 'pending';
      if (orderFilter === 'other') return o.status !== 'paid' && o.status !== 'pending';
      return true;
    });
  }, [myOrders, orderFilter]);

  useEffect(() => {
    if (!activePair) return;
    const isVideo = activePair.prod.type === 'course' || activePair.prod.type === 'master';
    if (isVideo) return;
    const fUrl = activePair.prod.fileUrl;
    const canDownload = activePair.prod.allowDownload !== false;
    const canReadOnline = !canDownload || activePair.prod.allowOnlineRead === true;
    if (
      canReadOnline &&
      (showPdfReader || !canDownload) &&
      fUrl &&
      isFirestoreFileUrl(fUrl) &&
      !resolvedCloudFiles[fUrl] &&
      loadingCloudKey !== fUrl
    ) {
      resolveFirestoreFileObjectUrl(fUrl)
        .then((res) => {
          setResolvedCloudFiles((prev) => ({
            ...prev,
            [fUrl]: { objectUrl: res.objectUrl, mimeType: res.mimeType, fileName: res.fileName },
          }));
        })
        .catch(() => {
          // Handled on explicit retry click if needed
        });
    }
  }, [activePair, showPdfReader, resolvedCloudFiles, loadingCloudKey]);

  if (!authReady) {
    return (
      <div className="max-w-[1360px] mx-auto px-4 md:px-7 py-28 grid place-items-center">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="w-10 h-10 rounded-full border-2 border-[var(--red)]/25 border-t-[var(--red)] animate-spin" />
          <span className="text-xs font-medium text-[var(--mute)]">ড্যাশবোর্ড লোড হচ্ছে...</span>
        </div>
      </div>
    );
  }

  // Guest Fallback when visiting #dashboard while signed out
  if (!user) {
    return (
      <div className="max-w-[1360px] mx-auto px-4 md:px-7 py-20">
        <div className="max-w-md mx-auto bg-[var(--card)] border border-[var(--line)] rounded-2xl p-8 text-center space-y-5 shadow-[0_18px_45px_-28px_rgba(15,23,42,0.18)]">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[var(--soft)] text-[var(--red)] grid place-items-center">
            <BookOpen className="w-7 h-7" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-2xl font-bold text-[var(--ink)]">স্টুডেন্ট ড্যাশবোর্ড</h1>
            <p className="text-sm text-[var(--mute)] leading-relaxed">
              আপনার এনরোল করা কোর্স, ক্লাস ভিডিও, প্রোগ্রেস ট্র্যাকার এবং পেমেন্ট রসিদ দেখতে লগইন করুন।
            </p>
          </div>
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => setAuthPromptOpen(true)}
              className="w-full py-3 rounded-xl bg-[var(--red)] hover:bg-[var(--red-d)] text-white font-semibold text-sm cursor-pointer transition-colors"
            >
              লগইন / রেজিস্ট্রেশন করুন
            </button>
            <button
              type="button"
              onClick={loginWithGoogle}
              className="w-full py-2.5 rounded-xl border border-[var(--line)] hover:border-[var(--red)] text-[var(--ink)] font-medium text-sm cursor-pointer transition-colors"
            >
              Continue with Google
            </button>
          </div>
        </div>
      </div>
    );
  }

  const ensureResolvedCloudFile = async (rawUrl: string) => {
    if (resolvedCloudFiles[rawUrl]) return resolvedCloudFiles[rawUrl];
    setLoadingCloudKey(rawUrl);
    try {
      const res = await resolveFirestoreFileObjectUrl(rawUrl);
      const entry = { objectUrl: res.objectUrl, mimeType: res.mimeType, fileName: res.fileName };
      setResolvedCloudFiles((prev) => ({ ...prev, [rawUrl]: entry }));
      return entry;
    } finally {
      setLoadingCloudKey((prev) => (prev === rawUrl ? null : prev));
    }
  };

  const handleDownloadResource = async (prod: Product, customUrl?: string, customName?: string) => {
    if (prod.type === 'course' || prod.type === 'master' || prod.allowDownload === false) {
      showToast('এই কনটেন্টটি ডাউনলোডের জন্য অনুমোদিত নয় — শুধুমাত্র অনলাইনে ব্যবহারযোগ্য');
      return;
    }
    const targetUrl = customUrl || prod.fileUrl;
    try {
      if (targetUrl && isFirestoreFileUrl(targetUrl)) {
        setLoadingCloudKey(`dl:${targetUrl}`);
      }
      await triggerDigitalDownload({
        rawUrl: targetUrl,
        fileName: customName || prod.fileName,
        fallbackTitle: prod.title,
        fallbackContent: `${brandBase} Academy Resource\nTitle: ${prod.title}\nAuthor: ${prod.who}\n\nSummary:\n${prod.desc}\n\nKey Takeaways:\n${prod.outcomes.map((o, idx) => `${idx + 1}. ${o}`).join('\n')}\n`,
      });
      showToast('ফাইল ডাউনলোড শুরু হয়েছে');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'ফাইল ডাউনলোড করা যায়নি');
    } finally {
      setLoadingCloudKey((prev) => (prev === `dl:${targetUrl}` ? null : prev));
    }
  };

  const handleSubmitNewReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewText.trim()) {
      showToast('রিভিউ লিখুন');
      return;
    }
    const targetId = reviewItemId || enrolledPairs[0]?.prod.id || 'general';
    setReviewBusy(true);
    try {
      await submitReview(targetId, reviewRating, reviewText.trim());
      setReviewText('');
      setReviewRating(5);
    } finally {
      setReviewBusy(false);
    }
  };

  const navGroups: {
    group: string;
    items: { key: StudentWorkspaceTab; label: string; icon: React.ReactNode; badge?: number }[];
  }[] = [
    {
      group: 'Overview',
      items: [{ key: 'overview', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> }],
    },
    {
      group: 'Learning',
      items: [
        {
          key: 'courses',
          label: 'My Courses',
          icon: <PlayCircle className="w-4 h-4" />,
          badge: videoCoursePairs.length || undefined,
        },
        {
          key: 'ebooks',
          label: 'eBook',
          icon: <BookOpen className="w-4 h-4" />,
          badge: ebookPairs.length || undefined,
        },
        {
          key: 'shop',
          label: 'Shop',
          icon: <ShoppingBag className="w-4 h-4" />,
          badge: shopPairs.length || undefined,
        },
        {
          key: 'certificates',
          label: 'Certificates',
          icon: <Award className="w-4 h-4" />,
          badge: completedCourses.length || undefined,
        },
      ],
    },
    {
      group: 'Billing & Community',
      items: [
        {
          key: 'orders',
          label: 'Orders & Invoices',
          icon: <Receipt className="w-4 h-4" />,
          badge: pendingCount || undefined,
        },
        { key: 'reviews', label: 'My Reviews', icon: <Star className="w-4 h-4" /> },
        { key: 'support', label: 'Help & Community', icon: <HelpCircle className="w-4 h-4" /> },
      ],
    },
    {
      group: 'Account',
      items: [{ key: 'profile', label: 'Profile Settings', icon: <Settings className="w-4 h-4" /> }],
    },
  ];

  const tabMeta: Record<StudentWorkspaceTab, { title: string; subtitle: string }> = {
    overview: {
      title: `স্বাগতম, ${headerDisplayName}`,
      subtitle: 'আপনার এনরোল করা কোর্স, eBook ও শপ প্রোডাক্ট ওভারভিউ',
    },
    courses: {
      title: activePair ? activePair.prod.title : 'আমার কোর্স ও ক্লাসরুম',
      subtitle: activePair
        ? 'রেকর্ডেড ক্লাস ও মডিউল তালিকা'
        : 'আপনার এনরোল করা সব ভিডিও কোর্স ও মাস্টারক্লাস',
    },
    ebooks: {
      title: activePair ? activePair.prod.title : 'আমার eBook',
      subtitle: activePair
        ? 'বিস্তারিত বিবরণ ও অনলাইন রিডার'
        : 'আপনার সংগৃহীত সব eBook ও PDF গাইড',
    },
    shop: {
      title: activePair ? activePair.prod.title : 'ডিজিটাল শপ',
      subtitle: activePair
        ? 'প্রোডাক্ট বিস্তারিত ও অ্যাক্সেস'
        : 'ডিজিটাল শপ থেকে কেনা সব প্রোডাক্ট',
    },
    certificates: {
      title: 'কোর্স সার্টিফিকেট',
      subtitle: '১০০% কোর্স সম্পন্ন করে ভেরিফাইড সার্টিফিকেট সংগ্রহ করুন',
    },
    orders: {
      title: 'অর্ডার ও পেমেন্ট ইনভয়েস',
      subtitle: 'সব ট্রানজেকশন হিস্ট্রি এবং প্রিন্টযোগ্য পেমেন্ট রসিদ',
    },
    reviews: {
      title: 'আমার রিভিউ ও ফিডব্যাক',
      subtitle: 'কোর্স ও লার্নিং অভিজ্ঞতা নিয়ে আপনার মতামত শেয়ার করুন',
    },
    support: {
      title: 'হেল্পলাইন ও কমিউনিটি',
      subtitle: 'সরাসরি মেন্টর সাপোর্ট, প্রাইভেট গ্রুপ ও সাধারণ প্রশ্নোত্তর',
    },
    profile: {
      title: 'প্রোফাইল ও নিরাপত্তা সেটিংস',
      subtitle: 'নাম, প্রোফাইল ছবি এবং অ্যাকাউন্ট পাসওয়ার্ড পরিবর্তন করুন',
    },
  };

  const renderClassroomPlayer = (enr: Enrollment, prod: Product) => {
    const allLessons = prod.modules.flatMap((m) => m.lessons);
    const totalCount = allLessons.length;
    const currentIdx = activeLesson ? allLessons.findIndex((l) => l.id === activeLesson.id) : -1;
    const prevLesson = currentIdx > 0 ? allLessons[currentIdx - 1] : null;
    const nextLesson = currentIdx >= 0 && currentIdx < allLessons.length - 1 ? allLessons[currentIdx + 1] : null;
    const isCompleted = activeLesson ? enr.completedLessons.includes(activeLesson.id) : false;
    const digitalUrls = getDigitalFileUrls(prod.fileUrl);
    const lessonResource = getDigitalFileUrls(activeLesson?.resourceUrl);

    const serverVideo =
      activeLesson && authorizedLessonVideo?.lessonId === activeLesson.id
        ? authorizedLessonVideo.videoSource
        : '';
    const resolvedVideoUrl = activeLesson
      ? serverVideo || vaultVideoMap[activeLesson.id] || activeLesson.videoUrl || ''
      : '';
    const studentCode =
      (activeLesson &&
        authorizedLessonVideo?.lessonId === activeLesson.id &&
        authorizedLessonVideo.studentId) ||
      formatStudentWatermarkId(user?.uid);
    const studentWatermarkName =
      headerDisplayName ||
      (activeLesson &&
        authorizedLessonVideo?.lessonId === activeLesson.id &&
        authorizedLessonVideo.studentName) ||
      'Student';

    const isVideoProd = prod.type === 'course' || prod.type === 'master';
    const canDownload = !isVideoProd && prod.allowDownload !== false;
    const canReadOnline = !isVideoProd && (!canDownload || prod.allowOnlineRead === true);
    const rawPreviewUrl =
      digitalUrls.previewUrl || (prod.fileUrl ? resolvedCloudFiles[prod.fileUrl]?.objectUrl : '') || '';
    const protectedPreview = rawPreviewUrl ? buildProtectedPdfPreviewUrl(rawPreviewUrl) : null;
    const digitalItems = (prod.digitalItems || []).filter((item) => item.title?.trim());
    const hasSidebar =
      (isVideoProd && prod.modules.length > 0) || (!isVideoProd && digitalItems.length > 0);
    const allModulesOpen =
      prod.modules.length > 0 && prod.modules.every((_, idx) => Boolean(expandedModules[idx]));

    return (
      <div className="space-y-4">
        {/* Classroom Header */}
        <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
              <button
                type="button"
                onClick={() =>
                  handleSwitchTab(isVideoProd ? 'courses' : prod.type === 'ebook' ? 'ebooks' : 'shop')
                }
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--red)] hover:underline cursor-pointer mb-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>
                  {isVideoProd
                    ? 'কোর্স তালিকায় ফিরে যান'
                    : prod.type === 'ebook'
                      ? 'eBook তালিকায় ফিরে যান'
                      : 'Shop তালিকায় ফিরে যান'}
                </span>
              </button>
              <h2 className="text-lg sm:text-xl font-bold text-[var(--ink)] leading-snug">{prod.title}</h2>
              <div className="text-xs text-[var(--mute)] mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span>মেন্টর: {prod.who}</span>
                <span>·</span>
                <span>{prod.lang || 'বাংলা'}</span>
                {(prod.type === 'course' || prod.type === 'master') && totalCount > 0 && (
                  <>
                    <span>·</span>
                    <span className="tabular-nums">
                      {prod.modules.length} মডিউল · {totalCount} লেসন
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3 flex-wrap shrink-0">
              {(prod.type === 'course' || prod.type === 'master') && (
                <div className="px-3.5 py-2 rounded-xl bg-[var(--bg)] border border-[var(--line)] min-w-[165px]">
                  <div className="flex items-center justify-between gap-3 text-[11px] font-medium text-[var(--mute)]">
                    <span>কোর্স প্রোগ্রেস</span>
                    <span className="text-[var(--ink)] font-semibold tabular-nums">
                      {enr.completedLessons.length}/{totalCount}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center gap-2.5">
                    <div className="flex-1 h-1.5 rounded-full bg-[var(--card)] border border-[var(--line)] overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${
                          enr.progressPct >= 100 ? 'bg-emerald-500' : 'bg-[var(--red)]'
                        }`}
                        style={{ width: `${enr.progressPct}%` }}
                      />
                    </div>
                    <span
                      className={`font-display font-bold text-xs tabular-nums ${
                        enr.progressPct >= 100 ? 'text-emerald-600' : 'text-[var(--red)]'
                      }`}
                    >
                      {enr.progressPct}%
                    </span>
                  </div>
                </div>
              )}
              {enr.progressPct >= 100 && (
                <button
                  type="button"
                  onClick={() => setCertificateProd(prod)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
                >
                  <Award className="w-4 h-4" />
                  <span>সার্টিফিকেট দেখুন</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Main Classroom Grid */}
        <div
          className={`grid grid-cols-1 gap-5 items-start ${
            hasSidebar ? 'xl:grid-cols-[1.55fr_1fr]' : ''
          }`}
        >
          {/* Player / Reader Card */}
          <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl overflow-hidden">
            {isVideoProd ? (
              <>
                <VideoPlayer
                  videoUrl={resolvedVideoUrl}
                  posterUrl={prod.img}
                  title={activeLesson?.title || prod.title}
                  summary={activeLesson?.summary || prod.desc}
                  duration={activeLesson?.duration}
                  courseTitle={prod.title}
                  progressPct={enr.progressPct}
                  requireAuth
                  isAuthenticated={Boolean(user)}
                  hasAccess={Boolean(user && enr.status === 'active')}
                  loadingVideo={loadingCourseVideos && !resolvedVideoUrl}
                  studentName={studentWatermarkName}
                  studentId={studentCode}
                  onRequireLogin={() => setAuthPromptOpen(true)}
                  onRequirePurchase={() => navigate(getCheckoutUrl(prod, products))}
                  onVideoCompleted={() => {
                    if (activeLesson && !enr.completedLessons.includes(activeLesson.id)) {
                      markLessonCompleted(enr, activeLesson.id, totalCount);
                    }
                  }}
                />

                {activeLesson && (
                  <div className="p-4 sm:p-5 space-y-3.5 border-t border-[var(--line)]">
                    <div className="flex items-start justify-between flex-wrap gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-semibold text-[var(--mute)] tabular-nums flex flex-wrap items-center gap-1.5">
                          <span className="text-[var(--red)]">লেসন {currentIdx + 1} / {totalCount}</span>
                          <span>·</span>
                          <span>{activeLesson.duration || 15} মিনিট</span>
                          {(resolvedVideoUrl || activeLesson.hasVideo || activeLesson.videoUrl) && (
                            <>
                              <span>·</span>
                              <span>HD সুরক্ষিত স্ট্রিম</span>
                            </>
                          )}
                        </div>
                        <h3 className="font-bold text-base sm:text-lg text-[var(--ink)] mt-0.5 leading-snug">
                          {activeLesson.title}
                        </h3>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleLessonComplete(enr, activeLesson.id, totalCount)}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                            isCompleted
                              ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                              : 'bg-[var(--red)] text-white hover:bg-[var(--red-d)]'
                          }`}
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>{isCompleted ? 'সম্পন্ন হয়েছে' : 'সম্পন্ন চিহ্নিত করুন'}</span>
                        </button>
                      </div>
                    </div>

                    {activeLesson.summary && (
                      <div className="px-3.5 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--line)]/70 text-xs sm:text-sm text-[var(--mute)] leading-relaxed">
                        {activeLesson.summary}
                      </div>
                    )}

                    {/* Previous / Next Lesson Controls */}
                    <div className="pt-3 border-t border-[var(--line)] flex items-center justify-between gap-3">
                      <button
                        type="button"
                        disabled={!prevLesson}
                        onClick={() => prevLesson && handleSelectLesson(prevLesson)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--line)] text-xs font-semibold text-[var(--ink)] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed hover:border-[var(--red)]"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>আগের লেসন</span>
                      </button>

                      <button
                        type="button"
                        disabled={!nextLesson}
                        onClick={() => nextLesson && handleSelectLesson(nextLesson)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--line)] text-xs font-semibold text-[var(--ink)] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed hover:border-[var(--red)]"
                      >
                        <span>পরবর্তী লেসন</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="p-6 sm:p-8 space-y-5">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-xl bg-[var(--soft)] text-[var(--red)] grid place-items-center shrink-0">
                    <FileText className="w-6 h-6" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-xl font-bold text-[var(--ink)]">{prod.title}</h3>
                    {prod.desc && <p className="text-sm text-[var(--mute)] mt-1">{prod.desc}</p>}
                    {prod.fileName && (
                      <div className="text-xs font-mono-num text-[var(--red)] mt-1.5">{prod.fileName}</div>
                    )}
                  </div>
                </div>

                {prod.ebookDetails?.trim() && (
                  <div className="p-4 rounded-xl bg-[var(--bg)] border border-[var(--line)] space-y-1.5">
                    <div className="font-semibold text-sm text-[var(--ink)]">বিস্তারিত বিবরণ:</div>
                    <p className="text-sm text-[var(--mute)] leading-relaxed whitespace-pre-line">
                      {prod.ebookDetails}
                    </p>
                  </div>
                )}

                {prod.outcomes.length > 0 && (
                  <div className="p-4 rounded-xl bg-[var(--bg)] border border-[var(--line)] space-y-2">
                    <div className="font-semibold text-sm text-[var(--ink)]">প্রধান বিষয়সমূহ:</div>
                    <ul className="space-y-1.5 text-sm text-[var(--mute)]">
                      {prod.outcomes.map((o, idx) => (
                        <li key={idx}>• {o}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3">
                  {canDownload ? (
                    <>
                      {digitalUrls.downloadUrl && !digitalUrls.isDataUrl && !digitalUrls.isFirestoreFile ? (
                        <a
                          href={digitalUrls.downloadUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          download={prod.fileName || undefined}
                          onClick={() => showToast('ফাইল ডাউনলোড শুরু হয়েছে')}
                          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[var(--red)] hover:bg-[var(--red-d)] text-white font-semibold text-sm cursor-pointer"
                        >
                          <Download className="w-4 h-4" />
                          <span>ফাইল ডাউনলোড করুন ({prod.size || 'PDF / ZIP'})</span>
                        </a>
                      ) : (
                        <button
                          type="button"
                          disabled={loadingCloudKey === `dl:${prod.fileUrl}`}
                          onClick={() => handleDownloadResource(prod)}
                          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[var(--red)] hover:bg-[var(--red-d)] text-white font-semibold text-sm cursor-pointer disabled:opacity-70"
                        >
                          <Download className="w-4 h-4" />
                          <span>
                            {loadingCloudKey === `dl:${prod.fileUrl}`
                              ? 'ডাউনলোড হচ্ছে...'
                              : `ফাইল ডাউনলোড করুন (${prod.size || 'PDF / ZIP'})`}
                          </span>
                        </button>
                      )}
                    </>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[var(--soft)] border border-[var(--red)]/20 text-xs font-bold text-[var(--red)]">
                      <Lock className="w-3.5 h-3.5" />
                      <span>শুধু অনলাইনে পড়া যাবে (ডাউনলোড বন্ধ)</span>
                    </span>
                  )}

                  {canReadOnline && (digitalUrls.previewUrl || digitalUrls.isFirestoreFile) && (
                    <button
                      type="button"
                      onClick={async () => {
                        const next = !showPdfReader;
                        setShowPdfReader(next);
                        if (next && digitalUrls.isFirestoreFile && prod.fileUrl) {
                          try {
                            await ensureResolvedCloudFile(prod.fileUrl);
                          } catch (err) {
                            showToast(err instanceof Error ? err.message : 'রিডার লোড করা যায়নি');
                          }
                        }
                      }}
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-[var(--line)] hover:border-[var(--red)] text-[var(--ink)] font-semibold text-sm cursor-pointer"
                    >
                      <Eye className="w-4 h-4 text-[var(--red)]" />
                      <span>{showPdfReader || !canDownload ? 'রিডার খোলা আছে' : 'অনলাইনে পড়ুন'}</span>
                    </button>
                  )}

                  {canReadOnline &&
                    canDownload &&
                    (digitalUrls.previewUrl || (prod.fileUrl && resolvedCloudFiles[prod.fileUrl]?.objectUrl)) &&
                    !digitalUrls.isDataUrl && (
                      <a
                        href={digitalUrls.previewUrl || resolvedCloudFiles[prod.fileUrl!]?.objectUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-4 py-3 rounded-xl border border-[var(--line)] text-sm font-medium text-[var(--ink)]"
                      >
                        <ExternalLink className="w-4 h-4" />
                        <span>নতুন ট্যাবে খুলুন</span>
                      </a>
                    )}
                </div>

                {canReadOnline &&
                  (showPdfReader || !canDownload) &&
                  (protectedPreview ||
                    (prod.fileUrl && (loadingCloudKey === prod.fileUrl || resolvedCloudFiles[prod.fileUrl]))) && (
                    <div
                      onContextMenu={(e) => e.preventDefault()}
                      className="relative rounded-xl overflow-hidden border border-[var(--line)] bg-neutral-100 dark:bg-neutral-900 h-[380px] sm:h-[540px] select-none"
                    >
                      {prod.fileUrl && loadingCloudKey === prod.fileUrl && !resolvedCloudFiles[prod.fileUrl] ? (
                        <div className="w-full h-full grid place-items-center text-sm text-[var(--mute)]">
                          PDF লোড হচ্ছে...
                        </div>
                      ) : protectedPreview ? (
                        <>
                          <iframe
                            src={protectedPreview.src}
                            title={prod.title}
                            className="w-full h-full border-0"
                          />
                          {!canDownload && protectedPreview.isGoogleDrive && (
                            <div
                              aria-hidden="true"
                              title="Read Online Only"
                              className="absolute top-1 right-1 w-14 h-14 z-10 bg-transparent cursor-not-allowed"
                            />
                          )}
                        </>
                      ) : (
                        <div className="w-full h-full grid place-items-center text-sm text-[var(--mute)]">
                          PDF রিডার লোড হচ্ছে...
                        </div>
                      )}
                    </div>
                  )}
              </div>
            )}
          </div>

          {/* Curriculum Accordion Playlist Sidebar (Video Courses Only) */}
          {isVideoProd && prod.modules.length > 0 && (
            <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl overflow-hidden flex flex-col max-h-[680px] xl:sticky xl:top-20">
              <div className="px-4 py-3.5 border-b border-[var(--line)] bg-[var(--card)] space-y-2 shrink-0">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h4 className="font-bold text-[15px] text-[var(--ink)]">কোর্স কারিকুলাম</h4>
                    <div className="text-[11px] text-[var(--mute)] tabular-nums mt-0.5">
                      {prod.modules.length} মডিউল · {enr.completedLessons.length}/{totalCount} লেসন সম্পন্ন
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const nextState: Record<number, boolean> = {};
                      prod.modules.forEach((_, idx) => {
                        nextState[idx] = !allModulesOpen;
                      });
                      setExpandedModules(nextState);
                    }}
                    className="px-2.5 py-1 rounded-lg border border-[var(--line)] hover:border-[var(--red)] bg-[var(--bg)] text-[11px] font-semibold text-[var(--ink)] cursor-pointer transition-colors whitespace-nowrap shrink-0"
                  >
                    {allModulesOpen ? 'সব ছোট করুন' : 'সব খুলুন'}
                  </button>
                </div>
                <div className="w-full h-1.5 rounded-full bg-[var(--bg)] overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      enr.progressPct >= 100 ? 'bg-emerald-500' : 'bg-[var(--red)]'
                    }`}
                    style={{ width: `${enr.progressPct}%` }}
                  />
                </div>
              </div>

              <div className="p-3 pb-6 space-y-2 overflow-y-auto lb-scroll-clean">
                {prod.modules.map((mod, mIdx) => {
                  const isModOpen = Boolean(expandedModules[mIdx]);
                  const modDoneCount = mod.lessons.filter((l) => enr.completedLessons.includes(l.id)).length;
                  const modTotalCount = mod.lessons.length;
                  const modMinutes = mod.lessons.reduce((sum, l) => sum + (Number(l.duration) || 0), 0);
                  const modAllDone = modTotalCount > 0 && modDoneCount === modTotalCount;
                  const hasActiveLesson = Boolean(activeLesson && mod.lessons.some((l) => l.id === activeLesson.id));

                  return (
                    <div
                      key={mIdx}
                      className={`rounded-xl border transition-colors overflow-hidden ${
                        hasActiveLesson
                          ? 'border-[var(--red)]/30 bg-[var(--card)]'
                          : 'border-[var(--line)] bg-[var(--card)]'
                      }`}
                    >
                      {/* Collapsible Module Header */}
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedModules((prev) => ({ ...prev, [mIdx]: !prev[mIdx] }))
                        }
                        aria-expanded={isModOpen}
                        className={`w-full px-3 py-2.5 flex items-center justify-between gap-2.5 text-left transition-colors cursor-pointer ${
                          hasActiveLesson ? 'bg-[var(--soft)]/45' : 'hover:bg-[var(--bg)]/80'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-6 h-6 rounded-md text-[11px] font-bold grid place-items-center shrink-0 tabular-nums transition-colors ${
                              modAllDone
                                ? 'bg-emerald-500 text-white'
                                : hasActiveLesson
                                  ? 'bg-[var(--soft)] text-[var(--red)] border border-[var(--red)]/25'
                                  : 'bg-[var(--bg)] border border-[var(--line)] text-[var(--mute)]'
                            }`}
                          >
                            {modAllDone ? (
                              <Check className="w-3.5 h-3.5 stroke-[2.75]" />
                            ) : (
                              String(mIdx + 1).padStart(2, '0')
                            )}
                          </span>

                          <div className="min-w-0">
                            <div className="text-[13px] font-semibold text-[var(--ink)] leading-snug line-clamp-2">
                              {mod.title}
                            </div>
                            <div className="text-[10.5px] text-[var(--mute)] tabular-nums mt-0.5 leading-none">
                              {modDoneCount}/{modTotalCount} সম্পন্ন
                              {modMinutes > 0 ? ` · ${modMinutes}m` : ''}
                            </div>
                          </div>
                        </div>

                        <ChevronDown
                          className={`w-4 h-4 text-[var(--mute)] shrink-0 transition-transform duration-200 ${
                            isModOpen ? 'rotate-180 text-[var(--red)]' : ''
                          }`}
                        />
                      </button>

                      {/* Indented Lessons inside Module */}
                      {isModOpen && (
                        <div className="p-1.5 space-y-0.5 border-t border-[var(--line)] bg-[var(--card)]">
                          {mod.lessons.map((lesson, lIdx) => {
                            const done = enr.completedLessons.includes(lesson.id);
                            const current = activeLesson?.id === lesson.id;

                            return (
                              <button
                                key={lesson.id}
                                type="button"
                                onClick={() => handleSelectLesson(lesson)}
                                className={`w-full text-left px-2.5 py-2 rounded-lg flex items-center justify-between gap-2 text-[12.5px] transition-colors cursor-pointer group/lesson ${
                                  current
                                    ? 'bg-[var(--soft)] text-[var(--red)] font-semibold'
                                    : done
                                      ? 'hover:bg-emerald-50/70 dark:hover:bg-emerald-950/20 text-[var(--ink)]'
                                      : 'hover:bg-[var(--bg)] text-[var(--ink)]'
                                }`}
                              >
                                <span className="flex items-center gap-2.5 min-w-0">
                                  {/* Filled emerald circle when video watched/completed, Play ring when active, empty circle when pending */}
                                  {done ? (
                                    <span
                                      title="লেসন সম্পন্ন হয়েছে"
                                      className="w-4.5 h-4.5 rounded-full bg-emerald-500 text-white grid place-items-center shrink-0"
                                    >
                                      <Check className="w-2.5 h-2.5 stroke-[3]" />
                                    </span>
                                  ) : current ? (
                                    <span
                                      title="এখন চলছে"
                                      className="w-4.5 h-4.5 rounded-full bg-[var(--red)] text-white grid place-items-center shrink-0"
                                    >
                                      <Play className="w-2 h-2 fill-white ml-0.5" />
                                    </span>
                                  ) : (
                                    <span className="w-4.5 h-4.5 rounded-full border-[1.75px] border-slate-300 dark:border-neutral-600 group-hover/lesson:border-[var(--red)]/60 bg-[var(--bg)] shrink-0 transition-colors" />
                                  )}

                                  <span className="min-w-0 flex items-baseline gap-1.5">
                                    <span className="text-[10.5px] font-medium text-[var(--mute)] tabular-nums shrink-0">
                                      {lIdx + 1}.
                                    </span>
                                    <span className="truncate">{lesson.title}</span>
                                  </span>
                                </span>

                                <span className="flex items-center gap-1.5 text-[11px] text-[var(--mute)] tabular-nums shrink-0">
                                  {lesson.resourceUrl && (
                                    <FileText className="w-3 h-3 text-[var(--red)]/75" />
                                  )}
                                  <span>{lesson.duration}m</span>
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Included Products / Chapters Sidebar (eBooks & Digital Bundles) */}
          {!isVideoProd && digitalItems.length > 0 && (
            <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl overflow-hidden flex flex-col max-h-[680px] xl:sticky xl:top-20">
              <div className="px-4 py-3.5 border-b border-[var(--line)] bg-[var(--card)] shrink-0">
                <h4 className="font-bold text-[15px] text-[var(--ink)]">
                  অন্তর্ভুক্ত প্রোডাক্ট ও অধ্যায়সমূহ
                </h4>
                <div className="text-[11px] text-[var(--mute)] tabular-nums mt-0.5">
                  মোট {digitalItems.length}টি আইটেম অন্তর্ভুক্ত রয়েছে
                </div>
              </div>

              <div className="p-3 pb-6 space-y-2.5 overflow-y-auto lb-scroll-clean">
                {digitalItems.map((item, idx) => (
                  <div
                    key={item.id || idx}
                    className="rounded-xl border border-[var(--line)] bg-[var(--bg)]/60 p-3.5 flex items-start gap-3"
                  >
                    <span className="w-7 h-7 rounded-lg bg-[var(--soft)] text-[var(--red)] font-bold text-xs grid place-items-center shrink-0 tabular-nums mt-0.5">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <div className="text-[13px] font-bold text-[var(--ink)] leading-snug">
                          {item.title}
                        </div>
                        {item.meta && (
                          <span className="px-2 py-0.5 rounded-md border border-[var(--line)] bg-[var(--card)] text-[10.5px] font-semibold text-[var(--mute)]">
                            {item.meta}
                          </span>
                        )}
                      </div>
                      {item.description && (
                        <p className="text-xs text-[var(--mute)] leading-relaxed whitespace-pre-line">
                          {item.description}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderSidebarInner = (isDrawer = false) => (
    <>
      {/* Brand Row */}
      <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-[var(--line)] shrink-0">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            setMobileMenuOpen(false);
            navigate('/');
          }}
          className="flex items-center gap-2.5 text-[var(--ink)] font-display font-bold text-base px-1"
        >
          <span className="w-7 h-7 rounded-lg overflow-hidden bg-[var(--red)] ring-1 ring-black/5 dark:ring-white/15 shadow-xs shrink-0">
            <img
              src={site.logo || BRAND_LOGO_IMG}
              alt={brandBase}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </span>
          <span>{brandBase} Student</span>
        </a>

        {isDrawer && (
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close menu"
            className="w-8 h-8 rounded-lg bg-[var(--bg)] hover:bg-[var(--soft)] border border-[var(--line)] text-[var(--ink)] grid place-items-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Navigation Groups */}
      <div className="flex flex-col gap-0.5 flex-1 overflow-y-auto lb-scroll-clean pr-0.5">
        {navGroups.map((g) => (
          <React.Fragment key={g.group}>
            <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--mute)] px-2.5 pt-3 pb-1">
              {g.group}
            </div>
            {g.items.map((item) => {
              const active = tab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleSwitchTab(item.key)}
                  className={`min-h-[38px] flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl text-[13.5px] whitespace-nowrap transition-colors cursor-pointer shrink-0 border ${
                    active
                      ? 'bg-[var(--soft)] text-[var(--red)] border-[var(--red)]/20 font-semibold'
                      : 'border-transparent text-[var(--mute)] font-medium hover:bg-[var(--bg)] hover:text-[var(--ink)]'
                  }`}
                >
                  <span className={active ? 'text-[var(--red)]' : ''}>{item.icon}</span>
                  <span>{item.label}</span>
                  {item.badge ? (
                    <span
                      className={`ml-auto px-1.5 py-0.5 rounded-full text-[10.5px] font-bold tabular-nums leading-none ${
                        active
                          ? 'bg-[var(--red)] text-white'
                          : 'bg-[var(--bg)] border border-[var(--line)] text-[var(--ink)]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </React.Fragment>
        ))}
      </div>

      {/* Sidebar Footer Actions */}
      <div className="flex flex-col gap-1 pt-2.5 border-t border-[var(--line)] shrink-0">
        {isAdmin && (
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              navigate('/admin');
            }}
            className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-[13px] font-semibold text-[var(--ink)] bg-[var(--soft)]/80 hover:bg-[var(--soft)] border border-[var(--red)]/20 transition-colors cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4 text-[var(--red)]" />
            <span>Admin Panel</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            navigate('/');
          }}
          className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-[13px] font-medium text-[var(--mute)] hover:bg-[var(--bg)] hover:text-[var(--ink)] transition-colors cursor-pointer"
        >
          <ExternalLink className="w-4 h-4" />
          <span>ওয়েবসাইটে ফিরুন</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            logout();
          }}
          className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-[13px] font-medium text-[var(--mute)] hover:bg-[var(--bg)] hover:text-[var(--red)] transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Logout</span>
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-[248px_1fr] bg-[#f6f7f9] dark:bg-[var(--bg)] text-[var(--ink)]">
      {/* Mobile Top Menu Bar (Theme-matched) */}
      <div className="lg:hidden sticky top-0 z-30 bg-[var(--card)]/95 backdrop-blur-md text-[var(--ink)] border-b border-[var(--line)] px-4 h-14 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open dashboard menu"
            className="w-9 h-9 rounded-xl bg-[var(--bg)] hover:bg-[var(--soft)] border border-[var(--line)] text-[var(--ink)] grid place-items-center cursor-pointer shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>

          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              navigate('/');
            }}
            className="flex items-center gap-2 font-display font-bold text-base truncate text-[var(--ink)]"
          >
            <span className="w-7 h-7 rounded-lg overflow-hidden bg-[var(--red)] ring-1 ring-black/5 dark:ring-white/15 shrink-0">
              <img
                src={site.logo || BRAND_LOGO_IMG}
                alt={brandBase}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </span>
            <span className="truncate">{brandBase} Student</span>
          </a>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isAdmin && (
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="px-2.5 py-1.5 rounded-lg bg-[var(--soft)] text-[var(--red)] border border-[var(--red)]/20 text-xs font-semibold cursor-pointer"
            >
              Admin
            </button>
          )}
          <button
            type="button"
            onClick={() => handleSwitchTab('profile')}
            aria-label="Profile"
            className="w-8 h-8 rounded-full overflow-hidden border border-[var(--line)] shrink-0 cursor-pointer"
          >
            {headerPhotoUrl && !headerImgBroken ? (
              <img
                src={headerPhotoUrl}
                alt={headerDisplayName}
                referrerPolicy="no-referrer"
                onError={() => setHeaderImgBroken(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="w-full h-full bg-[var(--red)] text-white grid place-items-center text-xs font-bold">
                {headerDisplayName.charAt(0).toUpperCase()}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Mobile Slide-Over Theme Sidebar Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs lg:hidden"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.25, ease: PREMIUM_EASE }}
              className="fixed inset-y-0 left-0 z-50 w-[268px] max-w-[85vw] bg-[var(--card)] text-[var(--ink)] border-r border-[var(--line)] p-3.5 flex flex-col gap-2.5 shadow-2xl lg:hidden"
            >
              {renderSidebarInner(true)}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Desktop Left SaaS Sidebar */}
      <aside className="hidden lg:flex lg:flex-col bg-[var(--card)] text-[var(--ink)] border-r border-[var(--line)] p-3.5 lg:sticky lg:top-0 lg:h-screen overflow-y-auto lb-scroll-clean gap-2.5">
        {renderSidebarInner(false)}
      </aside>

      {/* Main Workspace */}
      <div className="min-w-0 px-4 md:px-7 pb-16">
        {/* Sticky Top Workspace Bar */}
        <div className="sticky top-14 lg:top-0 z-20 bg-[#f6f7f9] dark:bg-[var(--bg)] border-b border-[var(--line)] py-3 mb-5 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px] max-w-md">
            <Search className="w-4 h-4 text-[var(--mute)] absolute left-3.5 top-3" />
            <input
              type="text"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder="আপনার কোর্স, লেসন বা অর্ডার খুঁজুন..."
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-[var(--line)] bg-[var(--card)] text-sm text-[var(--ink)] placeholder:text-[var(--mute)]"
            />
            {searchResults.length > 0 && (
              <div className="absolute left-0 right-0 top-11 bg-[var(--card)] border border-[var(--line)] rounded-xl shadow-xl z-30 overflow-hidden">
                {searchResults.map((r, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={r.action}
                    className="w-full text-left px-4 py-2.5 border-b last:border-0 border-[var(--line)] hover:bg-[var(--bg)] text-sm cursor-pointer"
                  >
                    <div className="text-[11px] text-[var(--mute)]">{r.kind}</div>
                    <div className="font-medium text-[var(--ink)] truncate">{r.label}</div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-lg border border-[var(--line)] bg-[var(--card)] text-[var(--ink)] cursor-pointer hover:border-[var(--red)] transition-colors"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => navigate('/courses')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--red)] hover:bg-[var(--red-d)] text-white text-xs font-semibold cursor-pointer transition-colors"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">নতুন কোর্স দেখুন</span>
              <span className="sm:hidden">কোর্স</span>
            </button>

            <button
              type="button"
              onClick={() => handleSwitchTab('profile')}
              className="inline-flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full border border-[var(--line)] bg-[var(--card)] hover:border-[var(--red)] transition-colors cursor-pointer"
            >
              {headerPhotoUrl && !headerImgBroken ? (
                <img
                  src={headerPhotoUrl}
                  alt={headerDisplayName}
                  referrerPolicy="no-referrer"
                  onError={() => setHeaderImgBroken(true)}
                  className="w-7 h-7 rounded-full object-cover"
                />
              ) : (
                <span className="w-7 h-7 rounded-full bg-[var(--red)] text-white grid place-items-center text-xs font-bold">
                  {headerDisplayName.charAt(0).toUpperCase()}
                </span>
              )}
              <span className="hidden sm:inline text-xs font-semibold text-[var(--ink)] max-w-[120px] truncate">
                {headerDisplayName}
              </span>
            </button>
          </div>
        </div>

        {/* Page Section Heading (Hidden inside active Classroom Player for cleaner theater focus) */}
        {!activePair && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold text-[var(--ink)]">{tabMeta[tab].title}</h1>
              <p className="text-sm text-[var(--mute)] mt-0.5">{tabMeta[tab].subtitle}</p>
            </div>
            <div className="text-xs text-[var(--mute)]">
              {user.email} · {isAdmin ? 'Administrator' : 'Verified Student'}
            </div>
          </div>
        )}

        {/* TAB 1: OVERVIEW */}
        {tab === 'overview' && (
          <div className="space-y-6">
            {/* KPI Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                {
                  label: 'এনরোল করা প্রোগ্রাম',
                  val: myEnrollments.length,
                  sub: `${videoCoursePairs.length} কোর্স · ${ebookPairs.length} eBook · ${shopPairs.length} শপ`,
                  icon: <BookOpen className="w-4 h-4 text-[var(--red)]" />,
                },
                {
                  label: 'সম্পন্ন লেসন',
                  val: `${totalCompletedLessons}/${totalCourseLessons || 0}`,
                  sub: 'সব কোর্স মিলিয়ে',
                  icon: <CheckCircle2 className="w-4 h-4 text-emerald-600" />,
                },
                {
                  label: 'গড় কমপ্লিশন',
                  val: `${avgProgress}%`,
                  sub: videoCoursePairs.length ? `${videoCoursePairs.length}টি অ্যাক্টিভ কোর্স` : 'কোনো কোর্স নেই',
                  icon: <PlayCircle className="w-4 h-4 text-[var(--red)]" />,
                },
                {
                  label: 'অর্জিত সার্টিফিকেট',
                  val: completedCourses.length,
                  sub: pendingCount > 0 ? `${pendingCount}টি অর্ডার যাচাইাধীন` : `${myOrders.filter((o) => o.status === 'paid').length}টি পেইড অর্ডার`,
                  icon: <Award className="w-4 h-4 text-amber-500" />,
                },
              ].map((k) => (
                <div
                  key={k.label}
                  className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[var(--mute)]">{k.label}</span>
                    <span className="w-8 h-8 rounded-lg bg-[var(--bg)] border border-[var(--line)] grid place-items-center shrink-0">
                      {k.icon}
                    </span>
                  </div>
                  <div>
                    <div className="font-display font-bold text-2xl sm:text-3xl text-[var(--ink)] tabular-nums">
                      {k.val}
                    </div>
                    <div className="text-xs text-[var(--mute)] mt-1">{k.sub}</div>
                  </div>
                </div>
              ))}
            </div>

            {/* Continue Learning Banner OR Empty Onboarding */}
            {continuePair ? (
              <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-5 sm:p-6 grid grid-cols-1 md:grid-cols-[260px_1fr] gap-5 items-center">
                <div className="aspect-video rounded-xl overflow-hidden bg-neutral-900 border border-[var(--line)]">
                  <img
                    src={continuePair.prod.img}
                    alt={continuePair.prod.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="space-y-3 min-w-0">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs font-bold uppercase tracking-wider text-[var(--red)]">
                      {continuePair.enr.progressPct >= 100 ? 'কোর্স সম্পন্ন হয়েছে' : 'শেখা চালিয়ে যান'}
                    </span>
                    <span className="text-xs font-semibold text-[var(--mute)] tabular-nums">
                      {continuePair.enr.completedLessons.length}/
                      {continuePair.prod.modules.reduce((acc, m) => acc + m.lessons.length, 0)} লেসন ·{' '}
                      {continuePair.enr.progressPct}%
                    </span>
                  </div>
                  <h2 className="text-xl font-bold text-[var(--ink)] truncate">{continuePair.prod.title}</h2>
                  <div className="w-full h-2 rounded-full bg-[var(--bg)] border border-[var(--line)] overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${
                        continuePair.enr.progressPct >= 100 ? 'bg-emerald-500' : 'bg-[var(--red)]'
                      }`}
                      style={{ width: `${continuePair.enr.progressPct}%` }}
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => handleOpenEnrolledProduct(continuePair.prod)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--red)] hover:bg-[var(--red-d)] text-white text-sm font-semibold cursor-pointer transition-colors"
                    >
                      <PlayCircle className="w-4 h-4" />
                      <span>ক্লাসরুমে প্রবেশ করুন</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSwitchTab('courses')}
                      className="px-4 py-2.5 rounded-xl border border-[var(--line)] hover:border-[var(--red)] text-sm font-medium text-[var(--ink)] cursor-pointer transition-colors"
                    >
                      সব কোর্স দেখুন
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-[var(--card)] border border-dashed border-[var(--line)] rounded-2xl p-10 text-center space-y-4">
                <div className="w-12 h-12 rounded-xl bg-[var(--soft)] text-[var(--red)] grid place-items-center mx-auto">
                  <BookOpen className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-bold text-[var(--ink)]">আপনার লার্নিং জার্নি শুরু করুন</h3>
                <p className="text-sm text-[var(--mute)] max-w-md mx-auto">
                  এখনো কোনো কোর্স বা eBook-এ এনরোল করা নেই। ক্যাটালগ থেকে প্রোগ্রাম বেছে নিয়ে এনরোল করুন।
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/courses')}
                  className="px-5 py-2.5 rounded-xl bg-[var(--red)] hover:bg-[var(--red-d)] text-white text-sm font-semibold cursor-pointer"
                >
                  সব প্রোগ্রাম দেখুন
                </button>
              </div>
            )}

            {/* Two-Column Overview Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-[1.4fr_1fr] gap-5 items-start">
              {/* My Active Enrollments */}
              <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-base text-[var(--ink)]">সাম্প্রতিক প্রোগ্রাম</h3>
                  {enrolledPairs.length > 0 && (
                    <button
                      type="button"
                      onClick={() => handleSwitchTab('courses')}
                      className="text-xs font-semibold text-[var(--red)] hover:underline cursor-pointer"
                    >
                      সবগুলো দেখুন →
                    </button>
                  )}
                </div>

                {enrolledPairs.length === 0 ? (
                  <p className="text-sm text-[var(--mute)] py-4">কোনো এনরোলমেন্ট পাওয়া যায়নি।</p>
                ) : (
                  <div className="divide-y divide-[var(--line)]">
                    {enrolledPairs.slice(0, 5).map(({ enr, prod }) => {
                      const isCourse = prod.type === 'course' || prod.type === 'master';
                      const canDl = !isCourse && prod.allowDownload !== false;
                      const canReadOnline = !isCourse && (!canDl || prod.allowOnlineRead === true);
                      const targetTab: StudentWorkspaceTab = isCourse
                        ? 'courses'
                        : prod.type === 'ebook'
                          ? 'ebooks'
                          : 'shop';
                      return (
                        <div key={enr.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <img
                              src={prod.img}
                              alt={prod.title}
                              referrerPolicy="no-referrer"
                              className="w-12 h-9 rounded-lg object-cover border border-[var(--line)] shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="font-semibold text-sm text-[var(--ink)] truncate">{prod.title}</div>
                              <div className="text-xs text-[var(--mute)] tabular-nums">
                                {isCourse
                                  ? `${enr.progressPct}% সম্পন্ন`
                                  : prod.type === 'ebook'
                                    ? canDl
                                      ? canReadOnline
                                        ? 'eBook · ডাউনলোড ও রিডিং'
                                        : 'eBook · ডাউনলোড'
                                      : 'eBook · শুধু অনলাইনে পড়ুন'
                                    : canDl
                                      ? canReadOnline
                                        ? 'Shop · ডাউনলোড ও রিডিং'
                                        : 'Shop · ডাউনলোড প্রস্তুত'
                                      : 'Shop · শুধু অনলাইনে পড়ুন'}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleOpenEnrolledProduct(prod)}
                            className="px-3 py-1.5 rounded-lg border border-[var(--line)] hover:border-[var(--red)] text-xs font-semibold text-[var(--ink)] shrink-0 cursor-pointer"
                          >
                            {isCourse
                              ? 'খুলুন'
                              : canDl
                                ? canReadOnline
                                  ? 'পড়ুন / ডাউনলোড'
                                  : 'ডাউনলোড'
                                : 'অনলাইনে পড়ুন'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Recent Orders & Support Card */}
              <div className="space-y-5">
                <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-base text-[var(--ink)]">সাম্প্রতিক অর্ডার</h3>
                    {myOrders.length > 0 && (
                      <button
                        type="button"
                        onClick={() => handleSwitchTab('orders')}
                        className="text-xs font-semibold text-[var(--red)] hover:underline cursor-pointer"
                      >
                        সব অর্ডার →
                      </button>
                    )}
                  </div>

                  {myOrders.length === 0 ? (
                    <p className="text-sm text-[var(--mute)]">কোনো অর্ডার হিস্ট্রি নেই।</p>
                  ) : (
                    <div className="divide-y divide-[var(--line)]">
                      {myOrders.slice(0, 4).map((o) => (
                        <div key={o.id} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-2 text-sm">
                          <div className="min-w-0">
                            <div className="font-medium text-[var(--ink)] truncate">{o.itemTitle}</div>
                            <div className="text-xs text-[var(--mute)] tabular-nums">
                              {new Date(o.createdAtMs).toLocaleDateString('en-GB')} · {formatPrice(o.amount)}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setReceiptOrder(o)}
                            className={`text-xs font-semibold px-2.5 py-1 rounded-lg border border-[var(--line)] cursor-pointer shrink-0 ${
                              o.status === 'paid'
                                ? 'text-emerald-600'
                                : o.status === 'pending'
                                  ? 'text-amber-600'
                                  : 'text-[var(--red)]'
                            }`}
                          >
                            {o.status === 'paid' ? 'রসিদ' : o.status}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-5 space-y-2">
                  <div className="font-bold text-sm text-[var(--ink)]">সাপোর্ট প্রয়োজন?</div>
                  <p className="text-xs text-[var(--mute)]">
                    কোর্স অ্যাক্সেস বা পেমেন্ট সংক্রান্ত যেকোনো সহায়তার জন্য সরাসরি কথা বলুন।
                  </p>
                  <button
                    type="button"
                    onClick={() => handleSwitchTab('support')}
                    className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--red)] hover:underline cursor-pointer"
                  >
                    <span>হেল্পলাইন ও কমিউনিটি খুলুন</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: MY COURSES & CLASSROOM PLAYER (Video Courses Only) */}
        {tab === 'courses' && (
          activePair && (activePair.prod.type === 'course' || activePair.prod.type === 'master') ? (
            renderClassroomPlayer(activePair.enr, activePair.prod)
          ) : unpurchasedPlayProd ? (
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => handleSwitchTab('courses')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--red)] hover:underline cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>আমার কোর্স তালিকায় ফিরুন</span>
              </button>
              <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl overflow-hidden">
                <VideoPlayer
                  posterUrl={unpurchasedPlayProd.img}
                  title={unpurchasedPlayProd.title}
                  courseTitle={unpurchasedPlayProd.title}
                  requireAuth
                  isAuthenticated={Boolean(user)}
                  hasAccess={false}
                  studentName={headerDisplayName}
                  studentId={formatStudentWatermarkId(user?.uid)}
                  onRequireLogin={() => setAuthPromptOpen(true)}
                  onRequirePurchase={() => navigate(getCheckoutUrl(unpurchasedPlayProd, products))}
                />
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    ['all', `সব (${videoCoursePairs.length})`],
                    ['active', 'চলমান'],
                    ['completed', `সম্পন্ন (${completedCourses.length})`],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setCourseFilter(key)}
                    className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                      courseFilter === key
                        ? 'bg-[var(--red)] text-white'
                        : 'bg-[var(--card)] border border-[var(--line)] text-[var(--ink)] hover:border-[var(--red)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {filteredCoursePairs.length === 0 ? (
                <div className="bg-[var(--card)] border border-dashed border-[var(--line)] rounded-2xl p-10 text-center space-y-3">
                  <p className="text-sm text-[var(--mute)]">এই ক্যাটাগরিতে কোনো কোর্স পাওয়া যায়নি।</p>
                  <button
                    type="button"
                    onClick={() => navigate('/courses')}
                    className="px-4 py-2 rounded-xl bg-[var(--red)] text-white text-xs font-semibold cursor-pointer"
                  >
                    কোর্স ব্রাউজ করুন
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                  {filteredCoursePairs.map(({ enr, prod }) => {
                    const totalLessons = prod.modules.reduce((acc, m) => acc + m.lessons.length, 0);
                    const isDoneCourse = enr.progressPct >= 100;
                    return (
                      <div
                        key={enr.id}
                        className="bg-[var(--card)] border border-[var(--line)] hover:border-[var(--red)]/40 rounded-2xl overflow-hidden flex flex-col transition-colors"
                      >
                        <div className="aspect-video bg-neutral-900 overflow-hidden relative">
                          <img
                            src={prod.img}
                            alt={prod.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="p-5 flex-1 flex flex-col gap-3">
                          <div className="flex items-center justify-between gap-2 text-xs font-semibold tabular-nums">
                            <span className={isDoneCourse ? 'text-emerald-600' : 'text-[var(--red)]'}>
                              {isDoneCourse ? 'কোর্স সম্পন্ন' : 'চলমান কোর্স'}
                            </span>
                            <span className="text-[var(--mute)]">
                              {`${prod.modules.length} মডিউল · ${enr.completedLessons.length}/${totalLessons} লেসন`}
                            </span>
                          </div>
                          <h3 className="font-bold text-lg text-[var(--ink)] leading-snug">{prod.title}</h3>

                          <div className="space-y-1.5">
                            <div className="w-full h-2 bg-[var(--bg)] rounded-full overflow-hidden border border-[var(--line)]">
                              <div
                                className={`h-full transition-all duration-300 ${
                                  isDoneCourse ? 'bg-emerald-500' : 'bg-[var(--red)]'
                                }`}
                                style={{ width: `${enr.progressPct}%` }}
                              />
                            </div>
                            <div className="text-[11px] font-semibold text-[var(--mute)] text-right tabular-nums">
                              {enr.progressPct}% সম্পন্ন
                            </div>
                          </div>

                          <div className="mt-auto pt-3 flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleOpenEnrolledProduct(prod)}
                              className="flex-1 py-2.5 rounded-xl bg-[var(--red)] hover:bg-[var(--red-d)] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                            >
                              <PlayCircle className="w-4 h-4" />
                              <span>ক্লাস শুরু করুন</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => navigate(getProductUrl(prod, products))}
                              className="px-3.5 py-2.5 rounded-xl border border-[var(--line)] hover:border-[var(--red)] text-sm font-medium text-[var(--ink)] cursor-pointer transition-colors"
                            >
                              বিবরণ
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )
        )}

        {/* TAB 3 & 4: DEDICATED EBOOK & SHOP SECTIONS */}
        {(tab === 'ebooks' || tab === 'shop') && (() => {
          const isEbookTab = tab === 'ebooks';
          if (
            activePair &&
            ((isEbookTab && activePair.prod.type === 'ebook') ||
              (!isEbookTab && activePair.prod.type === 'template'))
          ) {
            return renderClassroomPlayer(activePair.enr, activePair.prod);
          }

          const listPairs = isEbookTab ? ebookPairs : shopPairs;

          return (
            <div className="space-y-6">
              {listPairs.length === 0 ? (
                <div className="bg-[var(--card)] border border-dashed border-[var(--line)] rounded-2xl p-10 text-center space-y-3">
                  {isEbookTab ? (
                    <BookOpen className="w-8 h-8 text-[var(--red)] mx-auto" />
                  ) : (
                    <ShoppingBag className="w-8 h-8 text-[var(--red)] mx-auto" />
                  )}
                  <h3 className="text-lg font-bold text-[var(--ink)]">
                    {isEbookTab ? 'কোনো eBook এখনো কেনা হয়নি' : 'কোনো Shop প্রোডাক্ট এখনো কেনা হয়নি'}
                  </h3>
                  <p className="text-sm text-[var(--mute)]">
                    {isEbookTab
                      ? 'আপনি কোনো eBook বা PDF গাইড সংগ্রহ করলে সেগুলো এই সেকশনে দেখতে পাবেন।'
                      : 'আমাদের ডিজিটাল শপ থেকে কোনো প্রোডাক্ট কিনলে সেগুলো এখানে পেয়ে যাবেন।'}
                  </p>
                  <button
                    type="button"
                    onClick={() => navigate(isEbookTab ? '/ebooks' : '/shop')}
                    className="px-5 py-2.5 rounded-xl bg-[var(--red)] text-white text-sm font-semibold cursor-pointer"
                  >
                    {isEbookTab ? 'eBooks দেখুন' : 'Shop দেখুন'}
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {listPairs.map(({ enr, prod }) => {
                    const urls = getDigitalFileUrls(prod.fileUrl);
                    const canDownload = prod.allowDownload !== false;
                    const canReadOnline = !canDownload || prod.allowOnlineRead === true;
                    const isOpen = canReadOnline && inlineReaderId === prod.id;
                    const rawInlineUrl =
                      urls.previewUrl || (prod.fileUrl ? resolvedCloudFiles[prod.fileUrl]?.objectUrl : '') || '';
                    const protectedInline = rawInlineUrl ? buildProtectedPdfPreviewUrl(rawInlineUrl) : null;

                    return (
                      <div
                        key={enr.id}
                        className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-5 space-y-4"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                          <div className="flex items-start gap-4 min-w-0">
                            <img
                              src={prod.img}
                              alt={prod.title}
                              referrerPolicy="no-referrer"
                              className="w-16 h-16 rounded-xl object-cover border border-[var(--line)] shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                                <span className="text-[var(--red)] uppercase">
                                  {prod.type === 'ebook' ? 'eBook' : 'Shop'} {prod.size ? `· ${prod.size}` : ''}
                                </span>
                                {!canDownload && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--soft)] text-[11px] font-semibold text-[var(--red)]">
                                    <Lock className="w-3 h-3" />
                                    <span>শুধু অনলাইনে পড়া যাবে</span>
                                  </span>
                                )}
                              </div>
                              <h3 className="font-bold text-lg text-[var(--ink)] truncate mt-0.5">{prod.title}</h3>
                              {prod.fileName && (
                                <div className="text-xs font-mono-num text-[var(--mute)] truncate">{prod.fileName}</div>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {canDownload && (
                              urls.downloadUrl && !urls.isDataUrl && !urls.isFirestoreFile ? (
                                <a
                                  href={urls.downloadUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  download={prod.fileName || undefined}
                                  onClick={() => showToast('ফাইল ডাউনলোড শুরু হয়েছে')}
                                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[var(--red)] hover:bg-[var(--red-d)] text-white text-xs font-semibold cursor-pointer"
                                >
                                  <Download className="w-4 h-4" />
                                  <span>ডাউনলোড</span>
                                </a>
                              ) : (
                                <button
                                  type="button"
                                  disabled={loadingCloudKey === `dl:${prod.fileUrl}`}
                                  onClick={() => handleDownloadResource(prod)}
                                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[var(--red)] hover:bg-[var(--red-d)] text-white text-xs font-semibold cursor-pointer disabled:opacity-70"
                                >
                                  <Download className="w-4 h-4" />
                                  <span>{loadingCloudKey === `dl:${prod.fileUrl}` ? 'ডাউনলোড হচ্ছে...' : 'ডাউনলোড'}</span>
                                </button>
                              )
                            )}

                            {canReadOnline && (urls.previewUrl || urls.isFirestoreFile) && (
                              <button
                                type="button"
                                onClick={async () => {
                                  const nextOpen = isOpen ? null : prod.id;
                                  setInlineReaderId(nextOpen);
                                  if (nextOpen && urls.isFirestoreFile && prod.fileUrl) {
                                    try {
                                      await ensureResolvedCloudFile(prod.fileUrl);
                                    } catch (err) {
                                      showToast(err instanceof Error ? err.message : 'রিডার লোড করা যায়নি');
                                    }
                                  }
                                }}
                                className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer ${
                                  !canDownload
                                    ? 'bg-[var(--red)] hover:bg-[var(--red-d)] text-white'
                                    : 'border border-[var(--line)] hover:border-[var(--red)] text-[var(--ink)]'
                                }`}
                              >
                                <Eye className="w-4 h-4" />
                                <span>{isOpen ? 'রিডার বন্ধ' : 'অনলাইনে পড়ুন'}</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => handleOpenEnrolledProduct(prod)}
                              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[var(--line)] hover:border-[var(--red)] text-xs font-semibold text-[var(--ink)] cursor-pointer"
                            >
                              <span>বিস্তারিত</span>
                            </button>
                          </div>
                        </div>

                        {isOpen &&
                          (protectedInline ||
                            (prod.fileUrl && (loadingCloudKey === prod.fileUrl || resolvedCloudFiles[prod.fileUrl]))) && (
                            <div
                              onContextMenu={(e) => e.preventDefault()}
                              className="relative rounded-xl overflow-hidden border border-[var(--line)] bg-neutral-100 dark:bg-neutral-900 h-[440px] select-none"
                            >
                              {prod.fileUrl && loadingCloudKey === prod.fileUrl && !resolvedCloudFiles[prod.fileUrl] ? (
                                <div className="w-full h-full grid place-items-center text-sm text-[var(--mute)]">
                                  PDF লোড হচ্ছে...
                                </div>
                              ) : protectedInline ? (
                                <>
                                  <iframe
                                    src={protectedInline.src}
                                    title={prod.title}
                                    className="w-full h-full border-0"
                                  />
                                  {!canDownload && protectedInline.isGoogleDrive && (
                                    <div
                                      aria-hidden="true"
                                      title="Read Online Only"
                                      className="absolute top-1 right-1 w-14 h-14 z-10 bg-transparent cursor-not-allowed"
                                    />
                                  )}
                                </>
                              ) : null}
                            </div>
                          )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })()}

        {/* TAB 4: CERTIFICATES */}
        {tab === 'certificates' && (
          <div className="space-y-5">
            {videoCoursePairs.length === 0 ? (
              <div className="bg-[var(--card)] border border-dashed border-[var(--line)] rounded-2xl p-10 text-center space-y-3">
                <Award className="w-8 h-8 text-[var(--red)] mx-auto" />
                <h3 className="text-lg font-bold text-[var(--ink)]">কোনো কোর্স সার্টিফিকেট এখনো আনলক হয়নি</h3>
                <p className="text-sm text-[var(--mute)]">
                  যেকোনো ভিডিও কোর্স ১০০% সম্পন্ন করলে সাথে সাথেই আপনার নামের ডিজিটাল সার্টিফিকেট তৈরি হয়ে যাবে।
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {videoCoursePairs.map(({ enr, prod }) => {
                  const totalLessons = prod.modules.reduce((acc, m) => acc + m.lessons.length, 0);
                  const remaining = Math.max(0, totalLessons - enr.completedLessons.length);
                  const unlocked = enr.progressPct >= 100;

                  return (
                    <div
                      key={enr.id}
                      className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-5 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold uppercase tracking-wider text-[var(--red)]">
                            {unlocked ? 'Certificate Unlocked' : 'In Progress'}
                          </span>
                          <span className="text-xs font-semibold text-[var(--mute)] tabular-nums">
                            {enr.progressPct}%
                          </span>
                        </div>
                        <h3 className="text-lg font-bold text-[var(--ink)]">{prod.title}</h3>
                        <p className="text-xs text-[var(--mute)]">
                          {unlocked
                            ? 'অভিনন্দন! আপনি কোর্সের সবগুলো লেসন সফলভাবে সম্পন্ন করেছেন।'
                            : `সার্টিফিকেট আনলক করতে আরও ${remaining}টি লেসন সম্পন্ন করুন।`}
                        </p>
                        <div className="w-full h-2 rounded-full bg-[var(--bg)] border border-[var(--line)] overflow-hidden">
                          <div className="h-full bg-[var(--red)] transition-all" style={{ width: `${enr.progressPct}%` }} />
                        </div>
                      </div>

                      {unlocked ? (
                        <button
                          type="button"
                          onClick={() => setCertificateProd(prod)}
                          className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Award className="w-4 h-4" />
                          <span>সার্টিফিকেট দেখুন ও ডাউনলোড করুন</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleOpenEnrolledProduct(prod)}
                          className="w-full py-2.5 rounded-xl border border-[var(--line)] hover:border-[var(--red)] text-sm font-semibold text-[var(--ink)] cursor-pointer"
                        >
                          কোর্স সম্পন্ন করুন →
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 5: ORDERS & INVOICES */}
        {tab === 'orders' && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ['all', `সব (${myOrders.length})`],
                  ['paid', `Paid (${myOrders.filter((o) => o.status === 'paid').length})`],
                  ['pending', `Pending (${pendingCount})`],
                  ['other', 'অন্যান্য'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setOrderFilter(key)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                    orderFilter === key
                      ? 'bg-[var(--red)] text-white'
                      : 'bg-[var(--card)] border border-[var(--line)] text-[var(--ink)] hover:border-[var(--red)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl overflow-hidden">
              {filteredOrders.length === 0 ? (
                <div className="p-10 text-center text-[var(--mute)] text-sm">এই ফিল্টারে কোনো অর্ডার নেই।</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-[var(--bg)] border-b border-[var(--line)] text-xs text-[var(--mute)]">
                      <tr>
                        <th className="py-3 px-4">Order ID</th>
                        <th className="py-3 px-4">প্রোগ্রাম</th>
                        <th className="py-3 px-4">মাধ্যম</th>
                        <th className="py-3 px-4 text-right">পরিমাণ</th>
                        <th className="py-3 px-4">স্ট্যাটাস</th>
                        <th className="py-3 px-4 text-right">রসিদ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--line)]">
                      {filteredOrders.map((o) => (
                        <tr key={o.id} className="hover:bg-[var(--bg)]/50">
                          <td className="py-3.5 px-4 font-mono-num text-xs font-semibold">
                            <div className="text-[var(--ink)]">{o.id}</div>
                            <div className="text-[var(--mute)] font-normal">
                              {new Date(o.createdAtMs).toLocaleDateString('en-GB')}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 font-medium text-[var(--ink)]">{o.itemTitle}</td>
                          <td className="py-3.5 px-4 text-xs">
                            <div className="text-[var(--ink)]">{o.method}</div>
                            {o.trxId && <div className="text-[var(--mute)] font-mono-num">{o.trxId}</div>}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono-num font-semibold text-[var(--ink)] tabular-nums">
                            {formatPrice(o.amount)}
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-flex items-center gap-1 text-xs font-semibold ${
                                o.status === 'paid'
                                  ? 'text-emerald-600'
                                  : o.status === 'pending'
                                    ? 'text-amber-600'
                                    : 'text-[var(--red)]'
                              }`}
                            >
                              {o.status === 'paid' ? (
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              ) : (
                                <Clock className="w-3.5 h-3.5" />
                              )}
                              <span className="capitalize">{o.status}</span>
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => setReceiptOrder(o)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--line)] hover:border-[var(--red)] text-xs font-semibold text-[var(--ink)] cursor-pointer"
                            >
                              <Receipt className="w-3.5 h-3.5" />
                              <span>Receipt</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 6: REVIEWS */}
        {tab === 'reviews' && (
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.3fr] gap-6 items-start">
            {/* Inline Review Composer */}
            <form
              onSubmit={handleSubmitNewReview}
              className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-5 space-y-4"
            >
              <div className="flex items-center gap-2 font-bold text-base text-[var(--ink)]">
                <MessageSquare className="w-4 h-4 text-[var(--red)]" />
                <span>নতুন রিভিউ লিখুন</span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--mute)] mb-1.5">প্রোগ্রাম নির্বাচন করুন</label>
                <select
                  value={reviewItemId}
                  onChange={(e) => setReviewItemId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-sm text-[var(--ink)]"
                >
                  {enrolledPairs.length > 0 ? (
                    enrolledPairs.map(({ prod }) => (
                      <option key={prod.id} value={prod.id}>
                        {prod.title}
                      </option>
                    ))
                  ) : (
                    products.slice(0, 8).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--mute)] mb-1.5">রেটিং দিন</label>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setReviewRating(n)}
                      className="p-1.5 rounded-lg hover:bg-[var(--bg)] cursor-pointer"
                      aria-label={`${n} stars`}
                    >
                      <Star
                        className={`w-5 h-5 ${
                          n <= reviewRating ? 'text-amber-500 fill-amber-500' : 'text-[var(--mute)] opacity-35'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--mute)] mb-1.5">আপনার অভিজ্ঞতা</label>
                <textarea
                  rows={4}
                  value={reviewText}
                  onChange={(e) => setReviewText(e.target.value)}
                  placeholder="কোর্স বা গাইডলাইনটি আপনার ব্যবসার জন্য কতটা উপকারী ছিল লিখুন..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-sm text-[var(--ink)] resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={reviewBusy}
                className="w-full py-2.5 rounded-xl bg-[var(--red)] hover:bg-[var(--red-d)] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <Send className="w-4 h-4" />
                <span>{reviewBusy ? 'সাবমিট হচ্ছে...' : 'রিভিউ সাবমিট করুন'}</span>
              </button>
            </form>

            {/* Submitted Reviews List */}
            <div className="space-y-4">
              {myReviews.length === 0 ? (
                <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-10 text-center text-sm text-[var(--mute)]">
                  আপনি এখনো কোনো রিভিউ দেননি। পাশের ফর্ম থেকে প্রথম রিভিউ দিন।
                </div>
              ) : (
                myReviews.map((r) => {
                  const targetProd = products.find((p) => p.id === r.itemId);
                  return (
                    <div key={r.id} className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-0.5 text-amber-500">
                          {Array.from({ length: 5 }).map((_, idx) => (
                            <Star key={idx} className={`w-4 h-4 ${idx < r.rating ? 'fill-current' : 'opacity-25'}`} />
                          ))}
                        </div>
                        <span
                          className={`text-xs font-semibold ${
                            r.status === 'approved' ? 'text-emerald-600' : 'text-amber-600'
                          }`}
                        >
                          {r.status === 'approved' ? 'Published' : 'Awaiting Approval'}
                        </span>
                      </div>
                      {targetProd && (
                        <div className="text-xs font-semibold text-[var(--mute)]">{targetProd.title}</div>
                      )}
                      <p className="text-sm text-[var(--ink)] leading-relaxed">{r.text}</p>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* TAB 7: HELP & COMMUNITY */}
        {tab === 'support' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-6 space-y-4">
                <div className="w-11 h-11 rounded-xl bg-[var(--soft)] text-[var(--red)] grid place-items-center">
                  <Phone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-lg text-[var(--ink)]">Student Helpline</h3>
                  <p className="text-sm text-[var(--mute)] mt-1">
                    কোর্স অ্যাক্সেস, ভিডিও লোডিং বা পেমেন্ট ভেরিফিকেশন সংক্রান্ত যেকোনো প্রয়োজনে যোগাযোগ করুন।
                  </p>
                </div>
                <div className="space-y-1.5 text-sm">
                  <div className="font-mono-num font-bold text-[var(--ink)]">{site.ph}</div>
                  <div className="inline-flex items-center gap-1.5 text-[var(--mute)]">
                    <Mail className="w-4 h-4" />
                    <span>{site.em}</span>
                  </div>
                </div>
              </div>

              <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-6 space-y-4">
                <div className="w-11 h-11 rounded-xl bg-[var(--soft)] text-[var(--red)] grid place-items-center">
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-lg text-[var(--ink)]">প্রাইভেট স্টুডেন্ট কমিউনিটি</h3>
                  <p className="text-sm text-[var(--mute)] mt-1">
                    মেন্টর ও অন্যান্য উদ্যোক্তা শিক্ষার্থীদের সাথে আলোচনা এবং সাপ্তাহিক আপডেট পেতে গ্রুপে যুক্ত হোন।
                  </p>
                </div>
                {/^https?:\/\//.test(site.comm || '') ? (
                  <a
                    href={site.comm}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--red)] hover:bg-[var(--red-d)] text-white text-xs font-semibold"
                  >
                    <span>কমিউনিটিতে যোগ দিন</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                ) : (
                  <div className="text-xs text-[var(--mute)]">কমিউনিটি লিংক শীঘ্রই যুক্ত করা হবে।</div>
                )}
              </div>
            </div>

            {site.faq.length > 0 && (
              <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-6 space-y-3">
                <h3 className="font-bold text-lg text-[var(--ink)]">সাধারণ প্রশ্ন ও সমাধান</h3>
                <div className="divide-y divide-[var(--line)]">
                  {site.faq.map((item, idx) => {
                    const isOpen = openFaqIdx === idx;
                    return (
                      <div key={idx} className="py-3 first:pt-1 last:pb-1">
                        <button
                          type="button"
                          onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                          className="w-full flex items-center justify-between gap-3 text-left font-semibold text-sm text-[var(--ink)] cursor-pointer"
                        >
                          <span>{item.q}</span>
                          <ChevronDown
                            className={`w-4 h-4 text-[var(--mute)] shrink-0 transition-transform ${
                              isOpen ? 'rotate-180 text-[var(--red)]' : ''
                            }`}
                          />
                        </button>
                        {isOpen && <p className="mt-2 text-sm text-[var(--mute)] leading-relaxed">{item.a}</p>}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 8: PROFILE SETTINGS */}
        {tab === 'profile' && <ProfileSettingsPanel />}
      </div>

      {/* Printable Receipt Modal */}
      {receiptOrder && (
        <div
          className="fixed inset-0 z-50 bg-black/60 grid place-items-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setReceiptOrder(null);
          }}
        >
          <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-6 max-w-md w-full relative space-y-4">
            <button
              type="button"
              onClick={() => setReceiptOrder(null)}
              aria-label="Close"
              className="absolute right-4 top-4 text-[var(--mute)] hover:text-[var(--ink)] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="border-b border-[var(--line)] pb-3">
              <div className="text-xs font-bold uppercase tracking-wider text-[var(--red)]">Payment Receipt</div>
              <h3 className="text-xl font-bold mt-1 text-[var(--ink)]">{brandBase} Academy</h3>
            </div>
            <div className="space-y-2 text-sm tabular-nums">
              <div className="flex justify-between">
                <span className="text-[var(--mute)]">Order ID</span>
                <span className="font-mono-num font-semibold text-[var(--ink)]">{receiptOrder.id}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--mute)]">Student</span>
                <span className="font-medium text-[var(--ink)]">{receiptOrder.userName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--mute)]">Program</span>
                <span className="font-medium text-right max-w-[200px] text-[var(--ink)]">{receiptOrder.itemTitle}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--mute)]">Method</span>
                <span className="text-[var(--ink)]">{receiptOrder.method}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--mute)]">TrxID</span>
                <span className="font-mono-num text-[var(--ink)]">{receiptOrder.trxId || receiptOrder.id}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[var(--line)] font-bold text-base text-[var(--ink)]">
                <span>Total</span>
                <span className="text-[var(--red)]">{formatPrice(receiptOrder.amount)}</span>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 rounded-lg bg-[var(--red)] text-white text-xs font-semibold cursor-pointer"
              >
                Print Receipt
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Printable Certificate Modal */}
      {certificateProd && (
        <div
          className="fixed inset-0 z-50 bg-black/65 grid place-items-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCertificateProd(null);
          }}
        >
          <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-6 sm:p-8 max-w-xl w-full relative space-y-6">
            <button
              type="button"
              onClick={() => setCertificateProd(null)}
              aria-label="Close"
              className="absolute right-4 top-4 text-[var(--mute)] hover:text-[var(--ink)] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="border-2 border-[var(--red)]/30 rounded-xl p-6 sm:p-8 text-center space-y-4 bg-[var(--bg)]">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-[var(--soft)] text-[var(--red)]">
                <Award className="w-6 h-6" />
              </div>
              <div className="text-xs font-extrabold uppercase tracking-[0.2em] text-[var(--red)]">
                Certificate of Completion
              </div>
              <div className="text-sm text-[var(--mute)]">This certifies that</div>
              <div className="font-display text-2xl sm:text-3xl font-extrabold text-[var(--ink)]">
                {headerDisplayName}
              </div>
              <div className="text-sm text-[var(--mute)]">has successfully completed all modules of</div>
              <div className="font-bold text-lg sm:text-xl text-[var(--ink)]">{certificateProd.title}</div>

              <div className="pt-4 mt-4 border-t border-[var(--line)] grid grid-cols-3 gap-2 text-xs text-[var(--mute)]">
                <div>
                  <div className="font-semibold text-[var(--ink)]">{brandBase} Academy</div>
                  <div>Issued By</div>
                </div>
                <div>
                  <div className="font-semibold text-[var(--ink)]">{certificateProd.who}</div>
                  <div>Instructor</div>
                </div>
                <div>
                  <div className="font-mono-num font-semibold text-[var(--ink)]">
                    LB-{user.uid.slice(0, 4).toUpperCase()}-{certificateProd.id}
                  </div>
                  <div>Credential ID</div>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCertificateProd(null)}
                className="px-4 py-2 rounded-lg border border-[var(--line)] text-xs font-semibold text-[var(--ink)] cursor-pointer"
              >
                বন্ধ করুন
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 rounded-lg bg-[var(--red)] hover:bg-[var(--red-d)] text-white text-xs font-semibold cursor-pointer"
              >
                Print / Save PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
