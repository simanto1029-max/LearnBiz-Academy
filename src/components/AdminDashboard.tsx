import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  AlertCircle,
  BarChart3,
  Bot,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  DollarSign,
  Edit3,
  ExternalLink,
  FileText,
  GraduationCap,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Moon,
  Package,
  Plus,
  Search,
  Send,
  Settings,
  ShieldAlert,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Sun,
  Tag,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BRAND_LOGO_IMG, FOUNDER_PORTRAIT_IMG } from '../data/defaults';
import { AiConfig, OrderStatus, Product, ProductFAQ, SiteConfig } from '../types';
import { AdminProductEditor } from './AdminProductEditor';
import { PREMIUM_EASE } from './MotionPrimitives';
import { optimizeImageUpload } from '../utils/media';
import { AdminTab, getAdminUrl, resolveProductByParam } from '../utils/routing';

export const AdminDashboard: React.FC = () => {
  const {
    user,
    isAdmin,
    authReady,
    theme,
    toggleTheme,
    route,
    navigate,
    site,
    products,
    orders,
    enrollments,
    coupons,
    students,
    reviews,
    expenses,
    logs,
    aiConfig,
    aiCorrections,
    aiChatLogs,
    formatPrice,
    loginWithGoogle,
    seedDefaultDatabase,
    saveProduct,
    deleteProduct,
    toggleProductPublish,
    updateOrderStatus,
    deleteOrder,
    createManualAdminEnrollment,
    saveCoupon,
    deleteCoupon,
    approveReview,
    deleteReview,
    saveSiteConfig,
    addExpense,
    deleteExpense,
    toggleSuspendUser,
    toggleAdminRole,
    saveAiConfig,
    saveAiCorrection,
    deleteAiCorrection,
    markAiChatLogResolved,
    deleteAiChatLog,
    logout,
    showToast,
  } = useApp();

  const [tab, setTab] = useState<AdminTab>(() =>
    route.name === 'admin' && route.subTab ? route.subTab : 'dash'
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [rangeDays, setRangeDays] = useState<number>(30);
  const [globalSearch, setGlobalSearch] = useState('');
  const [prodQuery, setProdQuery] = useState('');
  const [prodType, setProdType] = useState('');
  const [prodStatus, setProdStatus] = useState('');
  const [orderQuery, setOrderQuery] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('');
  const [confirmDeleteOrderId, setConfirmDeleteOrderId] = useState<string | null>(null);
  const [deletingOrderId, setDeletingOrderId] = useState<string | null>(null);
  const [confirmDeleteProduct, setConfirmDeleteProduct] = useState<Product | null>(null);
  const [confirmDeleteProductChecked, setConfirmDeleteProductChecked] = useState(false);
  const [deletingProductId, setDeletingProductId] = useState<string | null>(null);
  const [studentQuery, setStudentQuery] = useState('');
  const [editing, setEditing] = useState<Product | null>(null);

  // Manual enrollment form state
  const [manItem, setManItem] = useState(products[0]?.id || '1');
  const [manName, setManName] = useState('');
  const [manEmail, setManEmail] = useState('');
  const [manPhone, setManPhone] = useState('');
  const [manMethod, setManMethod] = useState('bKash');
  const [manNote, setManNote] = useState('');
  const [manAmount, setManAmount] = useState('');
  const [manStatus, setManStatus] = useState<'paid' | 'pending'>('paid');

  // Coupon form state
  const [cpCode, setCpCode] = useState('');
  const [cpType, setCpType] = useState<'pct' | 'fix'>('pct');
  const [cpVal, setCpVal] = useState('20');
  const [cpExp, setCpExp] = useState('');
  const [cpLim, setCpLim] = useState('0');
  const [cpItem, setCpItem] = useState('');

  // Expense form state
  const [expLabel, setExpLabel] = useState('');
  const [expAmt, setExpAmt] = useState('');

  // Site / Content form drafts
  const [siteDraft, setSiteDraft] = useState<SiteConfig>(site);
  const [faqDraftText, setFaqDraftText] = useState(() =>
    site.faq.map((q) => `${q.q} | ${q.a}`).join('\n')
  );

  useEffect(() => {
    setSiteDraft(site);
    setFaqDraftText(site.faq.map((q) => `${q.q} | ${q.a}`).join('\n'));
  }, [site]);

  // AI Agent controls, Q&A corrections & sandbox state
  const [aiDraft, setAiDraft] = useState<AiConfig>(aiConfig);
  const [aiPromptsText, setAiPromptsText] = useState(() => (aiConfig.suggestedPrompts || []).join('\n'));
  const [corrEditingId, setCorrEditingId] = useState<string | undefined>(undefined);
  const [corrQuestion, setCorrQuestion] = useState('');
  const [corrAnswer, setCorrAnswer] = useState('');
  const [corrActive, setCorrActive] = useState(true);
  const corrFormRef = useRef<HTMLFormElement | null>(null);
  const [sandboxPrompt, setSandboxPrompt] = useState('');
  const [sandboxLoading, setSandboxLoading] = useState(false);
  const [sandboxResults, setSandboxResults] = useState<
    Array<{ id: string; question: string; answer: string; recommendedIds: string[]; error?: string }>
  >([]);

  useEffect(() => {
    setAiDraft(aiConfig);
    setAiPromptsText((aiConfig.suggestedPrompts || []).join('\n'));
  }, [aiConfig]);

  const prepareEditorProduct = (prod: Product): Product => {
    const isVid = prod.type === 'course' || prod.type === 'master';
    const canDl = isVid ? false : prod.allowDownload !== false;
    return {
      ...prod,
      allowDownload: canDl,
      allowOnlineRead: isVid ? false : canDl ? prod.allowOnlineRead === true : true,
      ebookDetails: prod.ebookDetails || '',
      digitalItems: prod.digitalItems ? prod.digitalItems.map((item) => ({ ...item })) : [],
      sections: { ...prod.sections },
      faq: prod.faq ? prod.faq.map((f) => ({ ...f })) : [],
      modules: prod.modules
        ? prod.modules.map((m) => ({
            ...m,
            lessons: m.lessons.map((l) => ({ ...l })),
          }))
        : [],
    };
  };

  const createFreshProductDraft = (): Product => ({
    id: `prod_${Date.now().toString(36)}`,
    type: 'course',
    title: '',
    desc: '',
    price: 1999,
    oldPrice: null,
    badges: 'FULL COURSE, RECORDED',
    who: site.fn.split(',')[0] || 'সিমান্ত রহমান',
    bio: '',
    level: 'সব লেভেল',
    size: '',
    lang: 'বাংলা',
    img: '/src/assets/images/course_ecommerce_1796298056107.jpg',
    fileName: '',
    fileUrl: '',
    allowDownload: false,
    allowOnlineRead: false,
    ebookDetails: '',
    digitalItems: [],
    outcomes: [],
    modules: [
      {
        title: 'মডিউল ১: পরিচিতি ও শুরু',
        badge: 'Free Preview',
        lessons: [
          {
            id: `lesson_${Date.now().toString(36)}_1`,
            title: 'কোর্স পরিচিতি ও রোডম্যাপ',
            duration: 15,
            preview: true,
            videoUrl: '',
            summary: '',
          },
        ],
      },
    ],
    faq: [],
    sections: { cur: true, faq: true, author: true, fb: true, rel: true, help: true, how: true, comm: true, pay: true },
    offerEnd: null,
    published: false,
    baseEnrolled: 0,
  });

  useEffect(() => {
    if (route.name !== 'admin') return;
    const targetTab: AdminTab = route.subTab || 'dash';
    setTab(targetTab);

    if (targetTab === 'items' && route.editTarget) {
      if (route.editTarget === 'new') {
        setEditing((prev) => {
          if (prev && !products.some((p) => p.id === prev.id)) return prev;
          return prepareEditorProduct(createFreshProductDraft());
        });
      } else {
        const resolved = resolveProductByParam(route.editTarget, products);
        if (resolved) {
          setEditing((prev) => (prev && prev.id === resolved.id ? prev : prepareEditorProduct(resolved)));
        }
      }
    } else {
      setEditing(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route, products]);

  const handleSwitchAdminTab = (nextTab: AdminTab) => {
    setTab(nextTab);
    setEditing(null);
    setMobileMenuOpen(false);
    if (nextTab === 'con' || nextTab === 'set' || nextTab === 'ann') {
      setSiteDraft(site);
      setFaqDraftText(site.faq.map((q) => `${q.q} | ${q.a}`).join('\n'));
    }
    if (nextTab === 'ai') {
      setAiDraft(aiConfig);
      setAiPromptsText((aiConfig.suggestedPrompts || []).join('\n'));
    }
    navigate(getAdminUrl({ tab: nextTab }));
  };

  const openEditor = (prod: Product) => {
    setEditing(prepareEditorProduct(prod));
    setTab('items');
    setMobileMenuOpen(false);
    navigate(getAdminUrl({ tab: 'items', editProduct: prod, allProducts: products }));
  };

  const openNewProduct = () => {
    const fresh = prepareEditorProduct(createFreshProductDraft());
    setEditing(fresh);
    setTab('items');
    setMobileMenuOpen(false);
    navigate(getAdminUrl({ tab: 'items', isNewProduct: true }));
  };

  const analytics = useMemo(() => {
    const cutoff = rangeDays ? Date.now() - rangeDays * 86400000 : 0;
    const paid = orders.filter((o) => o.status === 'paid' && o.createdAtMs >= cutoff);
    const rev = paid.reduce((a, o) => a + o.amount, 0);
    const fee = rev * ((Number(site.fee) || 0) / 100);
    const ex = expenses.filter((x) => x.createdAtMs >= cutoff).reduce((a, x) => a + x.amt, 0);
    const pending = orders.filter((o) => o.status === 'pending').length;
    const refunded = orders.filter((o) => o.status === 'refunded').reduce((a, o) => a + o.amount, 0);
    const aov = paid.length ? Math.round(rev / paid.length) : 0;
    return { paid, rev, fee, ex, gp: rev - fee, np: rev - fee - ex, pending, refunded, aov };
  }, [orders, expenses, rangeDays, site.fee]);

  const searchResults = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return [];
    return [
      ...products
        .filter((p) => p.title.toLowerCase().includes(q))
        .slice(0, 4)
        .map((p) => ({
          kind: 'Product',
          label: p.title,
          action: () => {
            setProdQuery(p.title);
            handleSwitchAdminTab('items');
            setGlobalSearch('');
          },
        })),
      ...students
        .filter((s) => `${s.displayName} ${s.email}`.toLowerCase().includes(q))
        .slice(0, 3)
        .map((s) => ({
          kind: 'Student',
          label: `${s.displayName} · ${s.email}`,
          action: () => {
            setStudentQuery(s.email);
            handleSwitchAdminTab('stu');
            setGlobalSearch('');
          },
        })),
      ...orders
        .filter((o) => `${o.id} ${o.userName} ${o.userEmail}`.toLowerCase().includes(q))
        .slice(0, 3)
        .map((o) => ({
          kind: 'Order',
          label: `${o.id} · ${o.userName}`,
          action: () => {
            handleSwitchAdminTab('ord');
            setOrderQuery(o.id);
            setGlobalSearch('');
          },
        })),
    ];
  }, [globalSearch, products, students, orders]);

  // Chart data (14 days)
  const chartDays = useMemo(() => {
    const n = rangeDays === 7 ? 7 : 14;
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const list = Array.from({ length: n }, (_, k) => {
      const d = new Date(+now - (n - 1 - k) * 86400000);
      return { date: d, total: 0 };
    });
    orders
      .filter((o) => o.status === 'paid')
      .forEach((o) => {
        const od = new Date(o.createdAtMs);
        od.setHours(0, 0, 0, 0);
        const match = list.find((item) => +item.date === +od);
        if (match) match.total += o.amount;
      });
    return list;
  }, [orders, rangeDays]);

  const chartMax = Math.max(...chartDays.map((d) => d.total), 1);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[var(--bg)] grid place-items-center p-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="w-10 h-10 rounded-full border-2 border-[var(--red)]/25 border-t-[var(--red)] animate-spin" />
          <span className="text-xs font-medium text-[var(--mute)]">অ্যাডমিন প্যানেল লোড হচ্ছে...</span>
        </div>
      </div>
    );
  }

  // Role-based access check!
  if (!user) {
    return (
      <div className="min-h-screen bg-[var(--bg)] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[var(--card)] border border-[var(--line)] rounded-2xl p-8 text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-xl bg-[var(--soft)] text-[var(--red)] grid place-items-center">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold">অ্যাডমিন লগইন প্রয়োজন</h1>
          <p className="text-sm text-[var(--mute)]">
            অ্যাডমিন প্যানেলে প্রবেশ করতে আপনার অনুমোদিত অ্যাডমিন গুগল অ্যাকাউন্ট দিয়ে সাইন ইন করুন।
          </p>
          <div className="flex flex-col gap-2.5 pt-2">
            <button
              type="button"
              onClick={loginWithGoogle}
              className="w-full py-2.5 rounded-xl bg-[var(--red)] text-white text-sm font-semibold cursor-pointer"
            >
              Google দিয়ে লগইন করুন
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="w-full py-2.5 rounded-xl border border-[var(--line)] text-sm font-medium cursor-pointer"
            >
              সাইটে ফিরে যান
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-[var(--bg)] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[var(--card)] border border-[var(--line)] rounded-2xl p-8 text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-xl bg-[var(--soft)] text-[var(--red)] grid place-items-center">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold">Access Denied</h1>
          <p className="text-sm text-[var(--mute)]">
            আপনার অ্যাকাউন্টে (<span className="font-semibold text-[var(--ink)]">{user.email}</span>) অ্যাডমিন অনুমতি নেই।
            এই পৃষ্ঠাটি শুধুমাত্র অ্যাডমিনদের জন্য সংরক্ষিত।
          </p>
          <div className="flex gap-2.5 justify-center pt-2">
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="px-4 py-2.5 rounded-xl bg-[var(--red)] text-white text-sm font-semibold cursor-pointer"
            >
              Student Dashboard
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="px-4 py-2.5 rounded-xl border border-[var(--line)] text-sm font-medium cursor-pointer"
            >
              Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  const pendingOrdersCount = orders.filter((o) => o.status === 'pending').length;
  const pendingReviewsCount = reviews.filter((r) => r.status === 'pending').length;
  const unresolvedAiLogsCount = aiChatLogs.filter((l) => !l.resolved).length;

  const navGroups: { group: string; items: { key: AdminTab; label: string; icon: React.ReactNode; badge?: number }[] }[] = [
    {
      group: 'Overview',
      items: [{ key: 'dash', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> }],
    },
    {
      group: 'Catalog',
      items: [{ key: 'items', label: 'Products', icon: <Package className="w-4 h-4" /> }],
    },
    {
      group: 'Sales',
      items: [
        { key: 'ord', label: 'Orders', icon: <ShoppingCart className="w-4 h-4" />, badge: pendingOrdersCount },
        { key: 'cp', label: 'Coupons', icon: <Tag className="w-4 h-4" /> },
        { key: 'fin', label: 'Finance', icon: <DollarSign className="w-4 h-4" /> },
      ],
    },
    {
      group: 'Customers',
      items: [{ key: 'stu', label: 'Students & Roles', icon: <Users className="w-4 h-4" /> }],
    },
    {
      group: 'Site',
      items: [
        { key: 'con', label: 'Content', icon: <FileText className="w-4 h-4" /> },
        { key: 'rev', label: 'Reviews', icon: <Megaphone className="w-4 h-4" />, badge: pendingReviewsCount },
        { key: 'ann', label: 'Announcements', icon: <Megaphone className="w-4 h-4" /> },
        { key: 'ai', label: 'AI Agent', icon: <Bot className="w-4 h-4" />, badge: unresolvedAiLogsCount },
      ],
    },
    {
      group: 'System',
      items: [
        { key: 'set', label: 'Settings', icon: <Settings className="w-4 h-4" /> },
        { key: 'log', label: 'Activity Log', icon: <Activity className="w-4 h-4" /> },
      ],
    },
  ];

  const handleCopyCsv = (rows: string[][]) => {
    const csv = rows
      .map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
    navigator.clipboard?.writeText(csv);
    showToast('CSV কপি হয়েছে');
  };

  const renderAdminSidebarInner = (isDrawer = false) => (
    <>
      <div className="flex items-center justify-between gap-2 pb-4 border-b border-[var(--line)] shrink-0">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            setMobileMenuOpen(false);
            navigate('/');
          }}
          className="flex items-center gap-2.5 text-[var(--ink)] font-display font-bold text-lg px-1"
        >
          <span className="w-8 h-8 rounded-lg overflow-hidden bg-[var(--red)] ring-1 ring-black/5 dark:ring-white/15 shadow-sm shrink-0">
            <img
              src={site.logo || BRAND_LOGO_IMG}
              alt={site.sn}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </span>
          <span>{site.sn} Admin</span>
        </a>

        {isDrawer && (
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close admin menu"
            className="w-8 h-8 rounded-lg bg-[var(--bg)] hover:bg-[var(--soft)] border border-[var(--line)] text-[var(--ink)] grid place-items-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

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
                  onClick={() => handleSwitchAdminTab(item.key)}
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

      <div className="flex flex-col gap-1 pt-2.5 border-t border-[var(--line)] shrink-0">
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            navigate('/dashboard');
          }}
          className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold text-[var(--ink)] bg-[var(--soft)]/80 hover:bg-[var(--soft)] border border-[var(--red)]/20 transition-colors cursor-pointer"
        >
          <GraduationCap className="w-4 h-4 text-[var(--red)]" />
          <span>Student Dashboard</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            navigate('/');
          }}
          className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-[var(--mute)] hover:bg-[var(--bg)] hover:text-[var(--ink)] transition-colors cursor-pointer"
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
          className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-[var(--mute)] hover:bg-[var(--bg)] hover:text-[var(--red)] transition-colors cursor-pointer"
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
            aria-label="Open admin menu"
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
                alt={site.sn}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </span>
            <span className="truncate">{site.sn} Admin</span>
          </a>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="px-2.5 py-1.5 rounded-lg bg-[var(--bg)] hover:bg-[var(--soft)] border border-[var(--line)] text-[var(--ink)] text-xs font-semibold cursor-pointer"
          >
            Student
          </button>
          <button
            type="button"
            onClick={openNewProduct}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--red)] text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add</span>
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
              {renderAdminSidebarInner(true)}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col bg-[var(--card)] text-[var(--ink)] border-r border-[var(--line)] p-3.5 lg:sticky lg:top-0 lg:h-screen overflow-y-auto lb-scroll-clean gap-2.5">
        {renderAdminSidebarInner(false)}
      </aside>

      {/* Main Content */}
      <div className="min-w-0 px-4 md:px-7 pb-16">
        {/* Sticky Admin Top Bar */}
        <div className="sticky top-14 lg:top-0 z-20 bg-[#f6f7f9] dark:bg-[var(--bg)] border-b border-[var(--line)] py-3 mb-5 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 text-[var(--mute)] absolute left-3.5 top-3" />
            <input
              type="text"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder="Search products, students, orders..."
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-[var(--line)] bg-[var(--card)] text-sm"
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
                    <div className="font-medium">{r.label}</div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-lg border border-[var(--line)] bg-[var(--card)] cursor-pointer"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--line)] bg-[var(--card)] text-xs font-semibold cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>View Site</span>
            </button>
            <button
              type="button"
              onClick={openNewProduct}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--red)] hover:bg-[var(--red-d)] text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Product</span>
            </button>
          </div>
        </div>

        {/* DASHBOARD TAB */}
        {tab === 'dash' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div>
                <h1 className="text-2xl font-bold">Admin Dashboard</h1>
                <p className="text-sm text-[var(--mute)]">Business overview, revenue, and enrollment management</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={seedDefaultDatabase}
                  className="px-3.5 py-2 rounded-xl border border-[var(--line)] bg-[var(--card)] text-xs font-semibold cursor-pointer"
                >
                  Sync Default Catalog
                </button>
                <select
                  value={rangeDays}
                  onChange={(e) => setRangeDays(Number(e.target.value))}
                  className="px-3 py-2 rounded-xl border border-[var(--line)] bg-[var(--card)] text-sm"
                >
                  <option value={7}>Last 7 days</option>
                  <option value={30}>Last 30 days</option>
                  <option value={90}>Last 90 days</option>
                  <option value={0}>All time</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: 'Revenue (Paid)', val: formatPrice(analytics.rev), sub: `${analytics.paid.length} paid orders` },
                { label: 'Enrollments', val: enrollments.filter((e) => e.status === 'active').length, sub: 'Active learners' },
                { label: 'Registered Users', val: students.length, sub: 'Students & Admins' },
                { label: 'Gross Profit', val: formatPrice(analytics.gp), sub: `After ${site.fee}% gateway fee` },
                { label: 'Net Profit', val: formatPrice(analytics.np), sub: 'After expenses' },
                { label: 'Avg. Order Value', val: formatPrice(analytics.aov), sub: 'Per paid order' },
                { label: 'Pending Orders', val: analytics.pending, sub: 'Needs verification' },
                { label: 'Products Live', val: `${products.filter((p) => p.published).length} / ${products.length}`, sub: 'Published / total' },
              ].map((k) => (
                <div key={k.label} className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-4">
                  <div className="text-xs text-[var(--mute)]">{k.label}</div>
                  <div className="font-display font-bold text-2xl mt-1 tabular-nums">{k.val}</div>
                  <div className="text-xs text-[var(--mute)] mt-0.5">{k.sub}</div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-[1.6fr_1fr] gap-5">
              <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-5">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-bold text-base flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-[var(--red)]" />
                    <span>Revenue ({chartDays.length} days)</span>
                  </h3>
                </div>
                <div className="h-44 flex items-end gap-2 pt-4">
                  {chartDays.map((d, idx) => {
                    const hPct = Math.max(4, Math.round((d.total / chartMax) * 100));
                    return (
                      <div key={idx} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                        <div
                          title={`${d.date.toLocaleDateString('en-GB')}: ${formatPrice(d.total)}`}
                          className="w-full bg-[var(--red)] rounded-t-md transition-all"
                          style={{ height: `${d.total ? hPct : 3}%`, opacity: d.total ? 1 : 0.2 }}
                        />
                        <span className="text-[10px] text-[var(--mute)] tabular-nums">{d.date.getDate()}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-5 space-y-3">
                <h3 className="font-bold text-base">Top Programs</h3>
                {products.slice(0, 5).map((p) => {
                  const pRev = orders
                    .filter((o) => o.itemId === p.id && o.status === 'paid')
                    .reduce((a, o) => a + o.amount, 0);
                  const count = enrollments.filter((e) => e.itemId === p.id && e.status === 'active').length;
                  return (
                    <div key={p.id} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium truncate max-w-[180px]">{p.title}</span>
                        <span className="font-mono-num text-[var(--mute)]">
                          {formatPrice(pRev)} · {count}
                        </span>
                      </div>
                      <div className="h-1.5 bg-[var(--bg)] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[var(--red)] rounded-full"
                          style={{ width: `${Math.min(100, count * 20 + 10)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-base">Recent Orders</h3>
                <button
                  type="button"
                  onClick={() => handleSwitchAdminTab('ord')}
                  className="text-xs font-semibold text-[var(--red)] hover:underline cursor-pointer"
                >
                  View all
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs text-[var(--mute)] border-b border-[var(--line)]">
                    <tr>
                      <th className="py-2.5 px-3">Order</th>
                      <th className="py-2.5 px-3">Customer</th>
                      <th className="py-2.5 px-3">Product</th>
                      <th className="py-2.5 px-3">Amount</th>
                      <th className="py-2.5 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--line)]">
                    {orders.slice(0, 6).map((o) => (
                      <tr key={o.id}>
                        <td className="py-3 px-3 font-mono-num text-xs font-semibold">{o.id}</td>
                        <td className="py-3 px-3 text-xs">
                          <div className="font-semibold">{o.userName}</div>
                          <div className="text-[var(--mute)]">{o.userEmail}</div>
                        </td>
                        <td className="py-3 px-3 text-xs">{o.itemTitle}</td>
                        <td className="py-3 px-3 font-mono-num text-xs font-semibold">{formatPrice(o.amount)}</td>
                        <td className="py-3 px-3">
                          <select
                            value={o.status}
                            onChange={(e) => updateOrderStatus(o, e.target.value as OrderStatus)}
                            className="px-2 py-1 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-xs font-semibold"
                          >
                            <option value="paid">paid</option>
                            <option value="pending">pending</option>
                            <option value="refunded">refunded</option>
                            <option value="failed">failed</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                    {orders.length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-sm text-[var(--mute)]">
                          No orders recorded yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* PRODUCTS TAB */}
        {tab === 'items' && (
          <div className="space-y-6">
            {editing ? (
              <AdminProductEditor
                key={editing.id}
                initialProduct={editing}
                isExisting={products.some((p) => p.id === editing.id)}
                onSave={async (next) => {
                  await saveProduct(next);
                  setEditing(null);
                  navigate(getAdminUrl({ tab: 'items' }));
                }}
                onCancel={() => {
                  setEditing(null);
                  navigate(getAdminUrl({ tab: 'items' }));
                }}
              />
            ) : (
              <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      value={prodQuery}
                      onChange={(e) => setProdQuery(e.target.value)}
                      placeholder="Filter products..."
                      className="px-3 py-2 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-sm"
                    />
                    <select
                      value={prodType}
                      onChange={(e) => setProdType(e.target.value)}
                      className="px-3 py-2 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-sm"
                    >
                      <option value="">All types</option>
                      <option value="course">course</option>
                      <option value="master">master</option>
                      <option value="ebook">ebook</option>
                      <option value="template">shop</option>
                    </select>
                    <select
                      value={prodStatus}
                      onChange={(e) => setProdStatus(e.target.value)}
                      className="px-3 py-2 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-sm"
                    >
                      <option value="">All status</option>
                      <option value="pub">Published</option>
                      <option value="draft">Draft</option>
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={openNewProduct}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--red)] hover:bg-[var(--red-d)] text-white text-xs sm:text-sm font-semibold cursor-pointer shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Product</span>
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="text-xs text-[var(--mute)] border-b border-[var(--line)]">
                      <tr>
                        <th className="py-2.5 px-3">Product</th>
                        <th className="py-2.5 px-3">Type</th>
                        <th className="py-2.5 px-3">Price</th>
                        <th className="py-2.5 px-3">FAQ</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--line)]">
                      {products
                        .filter(
                          (p) =>
                            (!prodType || p.type === prodType) &&
                            (!prodStatus || (prodStatus === 'pub' ? p.published : !p.published)) &&
                            (!prodQuery || p.title.toLowerCase().includes(prodQuery.toLowerCase()))
                        )
                        .map((p) => (
                          <tr key={p.id} className="hover:bg-[var(--bg)]/50 transition-colors">
                            <td className="py-3 px-3 flex items-center gap-3">
                              <img
                                src={p.img}
                                alt={p.title}
                                referrerPolicy="no-referrer"
                                className="w-16 aspect-video object-cover rounded-md border border-[var(--line)] shrink-0"
                              />
                              <span className="font-semibold">{p.title}</span>
                            </td>
                            <td className="py-3 px-3 uppercase text-xs font-bold text-[var(--red)]">
                              {p.type === 'template' ? 'shop' : p.type}
                              {(p.type === 'ebook' || p.type === 'template') && p.allowDownload === false && (
                                <span className="ml-1.5 inline-block px-1.5 py-0.5 rounded bg-[var(--soft)] text-[10px] font-semibold lowercase text-[var(--mute)]">
                                  online only
                                </span>
                              )}
                              {(p.type === 'ebook' || p.type === 'template') &&
                                p.allowDownload !== false &&
                                p.allowOnlineRead !== true && (
                                  <span className="ml-1.5 inline-block px-1.5 py-0.5 rounded bg-[var(--soft)] text-[10px] font-semibold lowercase text-[var(--mute)]">
                                    download only
                                  </span>
                                )}
                            </td>
                            <td className="py-3 px-3 font-mono-num">
                              {p.price <= 0 ? (
                                <span className="font-bold text-[var(--red)]">Free</span>
                              ) : (
                                formatPrice(p.price)
                              )}
                            </td>
                            <td className="py-3 px-3 text-xs text-[var(--mute)] tabular-nums">
                              {(p.faq || []).filter((f) => f.q.trim() && f.a.trim()).length}
                            </td>
                            <td className="py-3 px-3">
                              <button
                                type="button"
                                onClick={() => toggleProductPublish(p)}
                                className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                                  p.published
                                    ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                                    : 'bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300'
                                }`}
                              >
                                {p.published ? 'Published' : 'Draft'}
                              </button>
                            </td>
                            <td className="py-3 px-3 text-right space-x-2 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => openEditor(p)}
                                className="px-3 py-1.5 rounded-lg border border-[var(--line)] hover:border-[var(--red)] text-xs font-semibold cursor-pointer transition-colors"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                aria-label={`Delete ${p.title}`}
                                onClick={() => {
                                  setConfirmDeleteProductChecked(false);
                                  setConfirmDeleteProduct(p);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--line)] hover:border-red-500/60 hover:bg-red-500/10 text-xs font-semibold text-red-600 dark:text-red-400 cursor-pointer transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Delete</span>
                              </button>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>

                {/* Safe Product Delete Confirmation Modal */}
                <AnimatePresence>
                  {confirmDeleteProduct && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.16 }}
                      onClick={() => {
                        if (!deletingProductId) setConfirmDeleteProduct(null);
                      }}
                      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
                    >
                      <motion.div
                        initial={{ opacity: 0, scale: 0.96, y: 10 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.96, y: 10 }}
                        transition={{ duration: 0.18, ease: PREMIUM_EASE }}
                        onClick={(e) => e.stopPropagation()}
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="delete-product-title"
                        className="w-full max-w-md bg-[var(--card)] border border-[var(--line)] rounded-2xl p-6 shadow-2xl space-y-4"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-red-500/10 text-red-600 dark:text-red-400 grid place-items-center shrink-0">
                              <ShieldAlert className="w-5 h-5" />
                            </div>
                            <div>
                              <h3 id="delete-product-title" className="text-base font-bold text-[var(--ink)]">
                                প্রোডাক্ট ডিলিট নিশ্চিত করুন
                              </h3>
                              <p className="text-xs text-[var(--mute)]">
                                ডিলিট করলে এটি স্থায়ীভাবে মুছে যাবে
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={deletingProductId === confirmDeleteProduct.id}
                            onClick={() => setConfirmDeleteProduct(null)}
                            aria-label="Close confirmation"
                            className="p-1.5 rounded-lg text-[var(--mute)] hover:text-[var(--ink)] hover:bg-[var(--bg)] cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="flex items-center gap-3 p-3 rounded-xl border border-[var(--line)] bg-[var(--bg)]">
                          <img
                            src={confirmDeleteProduct.img}
                            alt={confirmDeleteProduct.title}
                            referrerPolicy="no-referrer"
                            className="w-16 aspect-video object-cover rounded-lg border border-[var(--line)] shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-[11px] font-bold uppercase text-[var(--red)]">
                              {confirmDeleteProduct.type}
                            </div>
                            <div className="font-semibold text-sm text-[var(--ink)] truncate">
                              {confirmDeleteProduct.title}
                            </div>
                            <div className="text-xs text-[var(--mute)] tabular-nums">
                              {confirmDeleteProduct.price <= 0
                                ? 'Free'
                                : formatPrice(confirmDeleteProduct.price)}{' '}
                              · {confirmDeleteProduct.published ? 'Published' : 'Draft'}
                            </div>
                          </div>
                        </div>

                        <p className="text-xs text-[var(--mute)] leading-relaxed">
                          ভুলে ক্লিক হয়ে থাকলে বাতিল করুন। অথবা মুছে না ফেলে শুধু ওয়েবসাইট থেকে লুকাতে চাইলে{' '}
                          <span className="font-semibold text-[var(--ink)]">Draft</span> করে রাখতে পারেন।
                        </p>

                        <label className="flex items-start gap-2.5 p-3 rounded-xl border border-red-500/25 bg-red-500/5 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={confirmDeleteProductChecked}
                            onChange={(e) => setConfirmDeleteProductChecked(e.target.checked)}
                            className="mt-0.5 w-4 h-4 accent-red-600 shrink-0 cursor-pointer"
                          />
                          <span className="text-xs font-medium text-[var(--ink)] leading-snug">
                            হ্যাঁ, আমি এই প্রোডাক্টটি স্থায়ীভাবে ডিলিট করতে চাই (এটি আর ফিরিয়ে আনা যাবে না)।
                          </span>
                        </label>

                        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                          <button
                            type="button"
                            disabled={deletingProductId === confirmDeleteProduct.id}
                            onClick={() => setConfirmDeleteProduct(null)}
                            className="px-3.5 py-2 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-xs font-semibold text-[var(--ink)] hover:bg-[var(--card)] cursor-pointer"
                          >
                            বাতিল করুন
                          </button>

                          {confirmDeleteProduct.published && (
                            <button
                              type="button"
                              disabled={deletingProductId === confirmDeleteProduct.id}
                              onClick={async () => {
                                const target = confirmDeleteProduct;
                                await toggleProductPublish(target);
                                setConfirmDeleteProduct(null);
                              }}
                              className="px-3.5 py-2 rounded-xl border border-amber-500/40 bg-amber-500/10 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-500/20 cursor-pointer"
                            >
                              Draft করুন
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={
                              !confirmDeleteProductChecked ||
                              deletingProductId === confirmDeleteProduct.id
                            }
                            onClick={async () => {
                              const targetId = confirmDeleteProduct.id;
                              setDeletingProductId(targetId);
                              try {
                                await deleteProduct(targetId);
                                setConfirmDeleteProduct(null);
                              } finally {
                                setDeletingProductId(null);
                              }
                            }}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>
                              {deletingProductId === confirmDeleteProduct.id
                                ? 'ডিলিট হচ্ছে...'
                                : 'স্থায়ীভাবে ডিলিট করুন'}
                            </span>
                          </button>
                        </div>
                      </motion.div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}
          </div>
        )}

        {/* ORDERS TAB */}
        {tab === 'ord' && (
          <div className="space-y-6">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const prod = products.find((p) => p.id === manItem) || products[0];
                if (!prod) return;
                await createManualAdminEnrollment({
                  product: prod,
                  name: manName,
                  email: manEmail,
                  phone: manPhone,
                  method: manMethod,
                  note: manNote,
                  couponCode: '',
                  amount: manAmount === '' ? prod.price : Number(manAmount),
                  status: manStatus,
                });
                setManName('');
                setManEmail('');
                setManPhone('');
                setManNote('');
                setManAmount('');
              }}
              className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-5 space-y-4"
            >
              <h3 className="font-bold text-base">Manual Enrollment</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <select
                  value={manItem}
                  onChange={(e) => setManItem(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-sm"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} ({p.price <= 0 ? 'Free' : formatPrice(p.price)})
                    </option>
                  ))}
                </select>
                <input
                  required
                  value={manName}
                  onChange={(e) => setManName(e.target.value)}
                  placeholder="Student Name"
                  className="px-3 py-2 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-sm"
                />
                <input
                  type="email"
                  required
                  value={manEmail}
                  onChange={(e) => setManEmail(e.target.value)}
                  placeholder="Student Email"
                  className="px-3 py-2 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-sm"
                />
                <input
                  value={manPhone}
                  onChange={(e) => setManPhone(e.target.value)}
                  placeholder="Phone"
                  className="px-3 py-2 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-sm"
                />
                <select
                  value={manMethod}
                  onChange={(e) => setManMethod(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-sm"
                >
                  <option value="bKash">bKash</option>
                  <option value="Nagad">Nagad</option>
                  <option value="Rocket">Rocket</option>
                  <option value="Bank">Bank</option>
                  <option value="Cash">Cash</option>
                </select>
                <input
                  value={manNote}
                  onChange={(e) => setManNote(e.target.value)}
                  placeholder="TrxID / Note"
                  className="px-3 py-2 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-sm"
                />
                <input
                  type="number"
                  min={0}
                  value={manAmount}
                  onChange={(e) => setManAmount(e.target.value)}
                  placeholder="Amount (blank = auto)"
                  className="px-3 py-2 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-sm"
                />
                <select
                  value={manStatus}
                  onChange={(e) => setManStatus(e.target.value as 'paid' | 'pending')}
                  className="px-3 py-2 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-sm"
                >
                  <option value="paid">paid</option>
                  <option value="pending">pending</option>
                </select>
              </div>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[var(--red)] text-white text-xs font-semibold cursor-pointer"
              >
                Add Enrollment
              </button>
            </form>

            <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-bold text-base">All Orders ({orders.length})</h3>
                <div className="flex flex-wrap gap-2">
                  <input
                    value={orderQuery}
                    onChange={(e) => setOrderQuery(e.target.value)}
                    placeholder="Search orders..."
                    className="px-3 py-1.5 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-xs"
                  />
                  <select
                    value={orderStatusFilter}
                    onChange={(e) => setOrderStatusFilter(e.target.value)}
                    className="px-3 py-1.5 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-xs"
                  >
                    <option value="">All Status</option>
                    <option value="paid">paid</option>
                    <option value="pending">pending</option>
                    <option value="refunded">refunded</option>
                    <option value="failed">failed</option>
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyCsv([
                        ['id', 'date', 'name', 'email', 'product', 'amount', 'method', 'status'],
                        ...orders.map((o) => [
                          o.id,
                          new Date(o.createdAtMs).toLocaleDateString('en-GB'),
                          o.userName,
                          o.userEmail,
                          o.itemTitle,
                          String(o.amount),
                          o.method,
                          o.status,
                        ]),
                      ])
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--line)] text-xs font-semibold cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy CSV</span>
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs text-[var(--mute)] border-b border-[var(--line)]">
                    <tr>
                      <th className="py-2.5 px-3">Order ID</th>
                      <th className="py-2.5 px-3">Student</th>
                      <th className="py-2.5 px-3">Product</th>
                      <th className="py-2.5 px-3">Amount</th>
                      <th className="py-2.5 px-3">Method / TrxID</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--line)]">
                    {orders
                      .filter(
                        (o) =>
                          (!orderStatusFilter || o.status === orderStatusFilter) &&
                          (!orderQuery ||
                            `${o.id} ${o.userName} ${o.userEmail} ${o.trxId || ''}`
                              .toLowerCase()
                              .includes(orderQuery.toLowerCase()))
                      )
                      .map((o) => (
                        <tr key={o.id}>
                          <td className="py-3 px-3 font-mono-num text-xs font-semibold">
                            <div>{o.id}</div>
                            <div className="text-[var(--mute)] font-normal">
                              {new Date(o.createdAtMs).toLocaleDateString('en-GB')}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-xs">
                            <div className="font-semibold">{o.userName}</div>
                            <div className="text-[var(--mute)]">{o.userEmail}</div>
                          </td>
                          <td className="py-3 px-3 text-xs">{o.itemTitle}</td>
                          <td className="py-3 px-3 font-mono-num text-xs font-semibold">{formatPrice(o.amount)}</td>
                          <td className="py-3 px-3 text-xs">
                            <div>{o.method}</div>
                            <div className="text-[var(--mute)] font-mono-num">{o.trxId || o.note}</div>
                          </td>
                          <td className="py-3 px-3">
                            <select
                              value={o.status}
                              onChange={(e) => updateOrderStatus(o, e.target.value as OrderStatus)}
                              className="px-2 py-1 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-xs font-semibold"
                            >
                              <option value="paid">paid</option>
                              <option value="pending">pending</option>
                              <option value="refunded">refunded</option>
                              <option value="failed">failed</option>
                            </select>
                          </td>
                          <td className="py-3 px-3 text-right whitespace-nowrap">
                            {confirmDeleteOrderId === o.id ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={deletingOrderId === o.id}
                                  onClick={async () => {
                                    setDeletingOrderId(o.id);
                                    try {
                                      await deleteOrder(o);
                                      setConfirmDeleteOrderId(null);
                                    } finally {
                                      setDeletingOrderId(null);
                                    }
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                                >
                                  {deletingOrderId === o.id ? '...' : 'মুছুন'}
                                </button>
                                <button
                                  type="button"
                                  disabled={deletingOrderId === o.id}
                                  onClick={() => setConfirmDeleteOrderId(null)}
                                  className="px-2 py-1 rounded-lg border border-[var(--line)] text-xs font-semibold cursor-pointer"
                                >
                                  না
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                aria-label={`Delete order ${o.id}`}
                                title="অর্ডার ডিলিট করুন"
                                onClick={() => setConfirmDeleteOrderId(o.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--line)] hover:border-red-500/60 hover:bg-red-500/10 text-xs font-semibold text-red-600 dark:text-red-400 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Delete</span>
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* COUPONS TAB */}
        {tab === 'cp' && (
          <div className="space-y-6">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await saveCoupon({
                  code: cpCode,
                  type: cpType,
                  val: Number(cpVal) || 10,
                  exp: cpExp,
                  lim: Number(cpLim) || 0,
                  itemId: cpItem,
                  active: true,
                });
                setCpCode('');
              }}
              className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-5 space-y-4"
            >
              <h3 className="font-bold text-base">Create Coupon</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  required
                  value={cpCode}
                  onChange={(e) => setCpCode(e.target.value.toUpperCase())}
                  placeholder="Code (e.g. EID30)"
                  className="px-3 py-2 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-sm uppercase"
                />
                <select
                  value={cpType}
                  onChange={(e) => setCpType(e.target.value as 'pct' | 'fix')}
                  className="px-3 py-2 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-sm"
                >
                  <option value="pct">Percentage (%)</option>
                  <option value="fix">Fixed Amount</option>
                </select>
                <input
                  type="number"
                  min={1}
                  required
                  value={cpVal}
                  onChange={(e) => setCpVal(e.target.value)}
                  placeholder="Value"
                  className="px-3 py-2 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-sm"
                />
                <input
                  type="date"
                  value={cpExp}
                  onChange={(e) => setCpExp(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-sm"
                />
                <input
                  type="number"
                  min={0}
                  value={cpLim}
                  onChange={(e) => setCpLim(e.target.value)}
                  placeholder="Limit (0 = unlimited)"
                  className="px-3 py-2 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-sm"
                />
                <select
                  value={cpItem}
                  onChange={(e) => setCpItem(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-sm"
                >
                  <option value="">All products</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[var(--red)] text-white text-xs font-semibold cursor-pointer"
              >
                Create Coupon
              </button>
            </form>

            <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-5 overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-[var(--mute)] border-b border-[var(--line)]">
                  <tr>
                    <th className="py-2.5 px-3">Code</th>
                    <th className="py-2.5 px-3">Discount</th>
                    <th className="py-2.5 px-3">Expires</th>
                    <th className="py-2.5 px-3">Used</th>
                    <th className="py-2.5 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line)]">
                  {coupons.map((c) => (
                    <tr key={c.code}>
                      <td className="py-3 px-3 font-mono-num font-bold">{c.code}</td>
                      <td className="py-3 px-3 tabular-nums">{c.type === 'pct' ? `${c.val}%` : formatPrice(c.val)}</td>
                      <td className="py-3 px-3 text-xs">{c.exp || '—'}</td>
                      <td className="py-3 px-3 tabular-nums">
                        {c.used}
                        {c.lim ? ` / ${c.lim}` : ''}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => deleteCoupon(c.code)}
                          className="text-xs text-[var(--red)] font-semibold hover:underline cursor-pointer"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                  {coupons.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-[var(--mute)]">
                        No coupons created yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* FINANCE TAB */}
        {tab === 'fin' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                { label: 'Revenue (Paid)', val: formatPrice(analytics.rev) },
                { label: `Gateway Fee (${site.fee}%)`, val: formatPrice(analytics.fee) },
                { label: 'Gross Profit', val: formatPrice(analytics.gp) },
                { label: 'Expenses', val: formatPrice(analytics.ex) },
                { label: 'Net Profit', val: formatPrice(analytics.np) },
                { label: 'Refunded', val: formatPrice(analytics.refunded) },
              ].map((k) => (
                <div key={k.label} className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-5">
                  <div className="text-xs text-[var(--mute)]">{k.label}</div>
                  <div className="font-display font-bold text-2xl mt-1 tabular-nums">{k.val}</div>
                </div>
              ))}
            </div>

            <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-5 space-y-4">
              <h3 className="font-bold text-base">Expenses</h3>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await addExpense(expLabel, Number(expAmt));
                  setExpLabel('');
                  setExpAmt('');
                }}
                className="flex flex-wrap gap-3"
              >
                <input
                  required
                  value={expLabel}
                  onChange={(e) => setExpLabel(e.target.value)}
                  placeholder="Expense description (e.g. Meta Ads)"
                  className="flex-1 min-w-[200px] px-3 py-2 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-sm"
                />
                <input
                  type="number"
                  min={0}
                  required
                  value={expAmt}
                  onChange={(e) => setExpAmt(e.target.value)}
                  placeholder="Amount"
                  className="w-36 px-3 py-2 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-sm"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[var(--red)] text-white text-xs font-semibold cursor-pointer"
                >
                  Add Expense
                </button>
              </form>

              <div className="divide-y divide-[var(--line)]">
                {expenses.map((ex) => (
                  <div key={ex.id} className="py-3 flex items-center justify-between text-sm">
                    <span>
                      {ex.label} · <span className="text-xs text-[var(--mute)]">{new Date(ex.createdAtMs).toLocaleDateString('en-GB')}</span>
                    </span>
                    <div className="flex items-center gap-3">
                      <span className="font-mono-num font-semibold">{formatPrice(ex.amt)}</span>
                      <button
                        type="button"
                        onClick={() => deleteExpense(ex.id)}
                        className="text-[var(--red)] cursor-pointer"
                        aria-label="Delete expense"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* STUDENTS & ROLES TAB */}
        {tab === 'stu' && (
          <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-bold text-base">Students &amp; Role Access ({students.length})</h3>
              <input
                value={studentQuery}
                onChange={(e) => setStudentQuery(e.target.value)}
                placeholder="Search students..."
                className="px-3 py-1.5 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-xs"
              />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-[var(--mute)] border-b border-[var(--line)]">
                  <tr>
                    <th className="py-2.5 px-3">User</th>
                    <th className="py-2.5 px-3">Role</th>
                    <th className="py-2.5 px-3">Enrolled</th>
                    <th className="py-2.5 px-3">Total Spent</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line)]">
                  {students
                    .filter(
                      (s) =>
                        !studentQuery ||
                        `${s.displayName} ${s.email}`.toLowerCase().includes(studentQuery.toLowerCase())
                    )
                    .map((s) => {
                      const sPaid = orders.filter((o) => o.userId === s.uid && o.status === 'paid');
                      const spent = sPaid.reduce((a, o) => a + o.amount, 0);
                      return (
                        <tr key={s.uid}>
                          <td className="py-3 px-3 text-xs">
                            <div className="font-semibold">{s.displayName}</div>
                            <div className="text-[var(--mute)]">{s.email || s.uid}</div>
                          </td>
                          <td className="py-3 px-3">
                            <span
                              className={`inline-flex items-center gap-1 text-xs font-bold ${
                                s.role === 'admin' ? 'text-[var(--red)]' : 'text-[var(--ink)]'
                              }`}
                            >
                              {s.role === 'admin' && <ShieldCheck className="w-3.5 h-3.5" />}
                              <span className="capitalize">{s.role}</span>
                            </span>
                          </td>
                          <td className="py-3 px-3 tabular-nums">{sPaid.length}</td>
                          <td className="py-3 px-3 font-mono-num">{formatPrice(spent)}</td>
                          <td className="py-3 px-3 text-xs font-semibold">
                            <span className={s.suspended ? 'text-[var(--red)]' : 'text-emerald-600'}>
                              {s.suspended ? 'Suspended' : 'Active'}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-right space-x-2 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => toggleAdminRole(s)}
                              className="px-2.5 py-1 rounded-lg border border-[var(--line)] text-xs font-semibold cursor-pointer"
                            >
                              {s.role === 'admin' ? 'Make Student' : 'Make Admin'}
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleSuspendUser(s)}
                              className="px-2.5 py-1 rounded-lg border border-[var(--red)] text-[var(--red)] text-xs font-semibold cursor-pointer"
                            >
                              {s.suspended ? 'Restore' : 'Suspend'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* CONTENT TAB */}
        {tab === 'con' && (
          <div className="space-y-6">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const parsedFaq: ProductFAQ[] = faqDraftText
                  .split('\n')
                  .map((l) => {
                    const parts = l.split('|');
                    return { q: (parts[0] || '').trim(), a: parts.slice(1).join('|').trim() };
                  })
                  .filter((q) => q.q);
                await saveSiteConfig({ ...siteDraft, faq: parsedFaq });
              }}
              className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-6 space-y-4"
            >
              <h3 className="font-bold text-base">Homepage &amp; Contact Content</h3>

              {/* Mentor & Founder Picture Editor */}
              <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)]/60 p-4 sm:p-5">
                <div className="flex flex-col sm:flex-row gap-5 items-start sm:items-center">
                  <label className="group relative w-32 sm:w-36 aspect-[10/11] rounded-2xl overflow-hidden border-2 border-[var(--line)] hover:border-[var(--red)] bg-[#140707] shrink-0 cursor-pointer transition-colors">
                    <img
                      src={siteDraft.fimg || FOUNDER_PORTRAIT_IMG}
                      alt="Mentor portrait preview"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-center"
                    />
                    <div className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1 text-white text-[11px] font-semibold">
                      <Upload className="w-4 h-4" />
                      <span>Change Photo</span>
                    </div>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const inputEl = e.currentTarget;
                        const file = inputEl.files?.[0];
                        inputEl.value = '';
                        if (!file) return;
                        try {
                          const optimized = await optimizeImageUpload(file, {
                            maxWidth: 1200,
                            maxDataUrlLength: 190000,
                          });
                          setSiteDraft({ ...siteDraft, fimg: optimized.dataUrl });
                          showToast('মেন্টর ছবি আপলোড হয়েছে — Save Content বাটনে ক্লিক করে সংরক্ষণ করুন।');
                        } catch (err) {
                          showToast(err instanceof Error ? err.message : 'ছবি আপলোড করা যায়নি।');
                        }
                      }}
                    />
                  </label>

                  <div className="flex-1 w-full space-y-3 min-w-0">
                    <div>
                      <div className="text-sm font-bold text-[var(--ink)] flex items-center gap-2">
                        <ImageIcon className="w-4 h-4 text-[var(--red)]" />
                        <span>Mentor / Founder Picture</span>
                      </div>
                      <p className="text-xs text-[var(--mute)] mt-0.5">
                        হোমপেজের মেন্টর ও প্রতিষ্ঠাতার ছবি এখান থেকে আপলোড অথবা ইমেজ লিংক দিয়ে পরিবর্তন করুন।
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--red)] hover:bg-[var(--red-d)] text-white text-xs font-semibold cursor-pointer transition-colors">
                        <Upload className="w-3.5 h-3.5" />
                        <span>Upload Picture</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const inputEl = e.currentTarget;
                            const file = inputEl.files?.[0];
                            inputEl.value = '';
                            if (!file) return;
                            try {
                              const optimized = await optimizeImageUpload(file, {
                                maxWidth: 1200,
                                maxDataUrlLength: 190000,
                              });
                              setSiteDraft({ ...siteDraft, fimg: optimized.dataUrl });
                              showToast('মেন্টর ছবি আপলোড হয়েছে — Save Content বাটনে ক্লিক করে সংরক্ষণ করুন।');
                            } catch (err) {
                              showToast(err instanceof Error ? err.message : 'ছবি আপলোড করা যায়নি।');
                            }
                          }}
                        />
                      </label>

                      <button
                        type="button"
                        onClick={() => {
                          setSiteDraft({ ...siteDraft, fimg: FOUNDER_PORTRAIT_IMG });
                          showToast('ডিফল্ট মেন্টর ছবি সেট করা হয়েছে — Save Content ক্লিক করুন।');
                        }}
                        className="px-3.5 py-2 rounded-xl border border-[var(--line)] hover:border-[var(--red)] bg-[var(--card)] text-xs font-semibold text-[var(--ink)] cursor-pointer transition-colors"
                      >
                        Reset Default
                      </button>
                    </div>

                    <label className="block text-xs font-semibold space-y-1">
                      <span className="text-[var(--mute)]">Or Paste Mentor Image URL</span>
                      <input
                        value={siteDraft.fimg?.startsWith('data:') ? '' : siteDraft.fimg || ''}
                        onChange={(e) => setSiteDraft({ ...siteDraft, fimg: e.target.value })}
                        placeholder={FOUNDER_PORTRAIT_IMG}
                        className="w-full px-3 py-2 rounded-lg border border-[var(--line)] bg-[var(--card)] text-xs font-normal"
                      />
                    </label>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(
                  [
                    ['h1', 'Hero Headline (Line 1)'],
                    ['h2', 'Hero Headline (Highlighted Line)'],
                    ['fn', 'Founder Name & Title'],
                    ['ph', 'Support Phone'],
                    ['em', 'Support Email'],
                    ['ad', 'Address'],
                    ['howto', 'How-to Video URL'],
                    ['comm', 'Community URL'],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="text-xs font-semibold space-y-1">
                    <span>{label}</span>
                    <input
                      value={siteDraft[key]}
                      onChange={(e) => setSiteDraft({ ...siteDraft, [key]: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-sm font-normal"
                    />
                  </label>
                ))}
              </div>
              <label className="block text-xs font-semibold space-y-1">
                <span>Hero Description</span>
                <textarea
                  value={siteDraft.hp}
                  onChange={(e) => setSiteDraft({ ...siteDraft, hp: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-sm font-normal"
                />
              </label>
              <label className="block text-xs font-semibold space-y-1">
                <span>Founder Message</span>
                <textarea
                  value={siteDraft.fm}
                  onChange={(e) => setSiteDraft({ ...siteDraft, fm: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-sm font-normal"
                />
              </label>
              <label className="block text-xs font-semibold space-y-1">
                <span>Homepage FAQ (Question | Answer per line)</span>
                <textarea
                  value={faqDraftText}
                  onChange={(e) => setFaqDraftText(e.target.value)}
                  className="w-full min-h-[120px] px-3 py-2 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-sm font-normal"
                />
              </label>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-[var(--red)] text-white text-sm font-semibold cursor-pointer"
              >
                Save Content
              </button>
            </form>
          </div>
        )}

        {/* REVIEWS TAB */}
        {tab === 'rev' && (
          <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-5 space-y-4">
            <h3 className="font-bold text-base">Student Reviews Moderation ({reviews.length})</h3>
            <div className="divide-y divide-[var(--line)]">
              {reviews.map((r) => (
                <div key={r.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-bold text-[var(--ink)]">{r.name}</span>
                      <span className="text-amber-500">{'★'.repeat(r.rating)}</span>
                      <span
                        className={`font-semibold ${
                          r.status === 'approved' ? 'text-emerald-600' : 'text-amber-600'
                        }`}
                      >
                        {r.status}
                      </span>
                    </div>
                    <p className="text-sm text-[var(--mute)] mt-1">{r.text}</p>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    {r.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => approveReview(r.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Approve</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => deleteReview(r.id)}
                      className="px-3 py-1.5 rounded-lg border border-[var(--red)] text-[var(--red)] text-xs font-semibold cursor-pointer"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ANNOUNCEMENTS TAB */}
        {tab === 'ann' && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await saveSiteConfig(siteDraft);
            }}
            className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-6 space-y-4 max-w-2xl"
          >
            <h3 className="font-bold text-base">Site-Wide Announcement Banner</h3>
            <label className="block text-xs font-semibold space-y-1">
              <span>Banner Text</span>
              <input
                value={siteDraft.ann.text}
                onChange={(e) => setSiteDraft({ ...siteDraft, ann: { ...siteDraft.ann, text: e.target.value } })}
                className="w-full px-3 py-2 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-sm font-normal"
              />
            </label>
            <label className="block text-xs font-semibold space-y-1">
              <span>Link (e.g. /courses or https://...)</span>
              <input
                value={siteDraft.ann.link}
                onChange={(e) => setSiteDraft({ ...siteDraft, ann: { ...siteDraft.ann, link: e.target.value } })}
                className="w-full px-3 py-2 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-sm font-normal"
              />
            </label>
            <label className="inline-flex items-center gap-2 text-sm font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={siteDraft.ann.on}
                onChange={(e) => setSiteDraft({ ...siteDraft, ann: { ...siteDraft.ann, on: e.target.checked } })}
              />
              <span>Show announcement bar on site</span>
            </label>
            <div>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-[var(--red)] text-white text-sm font-semibold cursor-pointer"
              >
                Save Announcement
              </button>
            </div>
          </form>
        )}

        {/* SETTINGS TAB */}
        {/* AI AGENT TAB */}
        {tab === 'ai' && (
          <div className="space-y-6 max-w-5xl">
            {/* Live Sync Status Summary */}
            <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-[var(--soft)] text-[var(--red)] grid place-items-center shrink-0">
                  <Bot className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-bold text-lg flex items-center gap-2">
                    <span>AI Course &amp; Support Agent</span>
                    <span
                      className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                        aiConfig.enabled
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-neutral-500/15 text-[var(--mute)]'
                      }`}
                    >
                      {aiConfig.enabled ? 'Live on Website' : 'Disabled'}
                    </span>
                  </h2>
                  <p className="text-xs text-[var(--mute)]">
                    ওয়েবসাইটে নতুন কোর্স, eBook, PDF বা দাম আপডেট করলেই AI স্বয়ংক্রিয়ভাবে সর্বশেষ তথ্য পড়ে উত্তর দেয়।
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                <span className="px-3 py-1.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] font-semibold">
                  {products.filter((p) => p.published).length} Live Products
                </span>
                <span className="px-3 py-1.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] font-semibold">
                  {aiCorrections.filter((c) => c.active).length} Active Fixes
                </span>
                <span className="px-3 py-1.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] font-semibold">
                  {aiChatLogs.length} Student Logs
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              {/* Card 1: Agent Controls & Custom Rules */}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const prompts = aiPromptsText
                    .split('\n')
                    .map((x) => x.trim())
                    .filter(Boolean)
                    .slice(0, 6);
                  await saveAiConfig({
                    ...aiDraft,
                    suggestedPrompts: prompts,
                  });
                }}
                className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-6 space-y-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-bold text-base flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[var(--red)]" />
                    <span>Agent Controls &amp; Instructions</span>
                  </h3>
                </div>

                <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] cursor-pointer">
                  <div>
                    <div className="text-sm font-semibold">Show Floating AI Chat on Website</div>
                    <div className="text-xs text-[var(--mute)]">ভিজিটরদের জন্য নিচের ডানদিকে AI বাটন চালু/বন্ধ করুন</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={aiDraft.enabled}
                    onChange={(e) => setAiDraft({ ...aiDraft, enabled: e.target.checked })}
                    className="w-5 h-5 accent-[var(--red)] cursor-pointer"
                  />
                </label>

                <label className="block text-xs font-semibold space-y-1">
                  <span>Bot Display Name</span>
                  <input
                    value={aiDraft.botName}
                    maxLength={60}
                    onChange={(e) => setAiDraft({ ...aiDraft, botName: e.target.value })}
                    placeholder="LearnBiz AI Assistant"
                    className="w-full px-3 py-2 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-sm font-normal"
                  />
                </label>

                <label className="block text-xs font-semibold space-y-1">
                  <span>Welcome Message</span>
                  <textarea
                    value={aiDraft.welcomeMsg}
                    maxLength={500}
                    onChange={(e) => setAiDraft({ ...aiDraft, welcomeMsg: e.target.value })}
                    className="w-full min-h-[78px] px-3 py-2 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-sm font-normal"
                  />
                </label>

                <label className="block text-xs font-semibold space-y-1">
                  <span>Starter Prompts (1 per line, max 6)</span>
                  <textarea
                    value={aiPromptsText}
                    onChange={(e) => setAiPromptsText(e.target.value)}
                    placeholder="কোন কোন কোর্স এখন পাওয়া যাচ্ছে?"
                    className="w-full min-h-[82px] px-3 py-2 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-sm font-normal"
                  />
                </label>

                <label className="block text-xs font-semibold space-y-1">
                  <span>Custom Rules &amp; Behavior Instructions</span>
                  <textarea
                    value={aiDraft.systemRules}
                    maxLength={4000}
                    onChange={(e) => setAiDraft({ ...aiDraft, systemRules: e.target.value })}
                    placeholder="যেমন: সবসময় সহজ বাংলায় উত্তর দাও। কেউ ছাড় বা ডিসকাউন্ট জানতে চাইলে..."
                    className="w-full min-h-[110px] px-3 py-2 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-sm font-normal"
                  />
                </label>

                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[var(--red)] hover:bg-[var(--red-d)] text-white text-sm font-semibold cursor-pointer"
                >
                  Save AI Settings
                </button>
              </form>

              {/* Card 2: Q&A Overrides & Answer Corrections */}
              <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-6 space-y-5">
                <form
                  ref={corrFormRef}
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await saveAiCorrection({
                      id: corrEditingId,
                      question: corrQuestion,
                      answer: corrAnswer,
                      active: corrActive,
                    });
                    setCorrEditingId(undefined);
                    setCorrQuestion('');
                    setCorrAnswer('');
                    setCorrActive(true);
                  }}
                  className="space-y-3.5 pb-5 border-b border-[var(--line)]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-base flex items-center gap-2">
                      <Edit3 className="w-4 h-4 text-[var(--red)]" />
                      <span>{corrEditingId ? 'Edit Answer Correction' : 'Fix AI Answer (Q&A Override)'}</span>
                    </h3>
                    {corrEditingId && (
                      <button
                        type="button"
                        onClick={() => {
                          setCorrEditingId(undefined);
                          setCorrQuestion('');
                          setCorrAnswer('');
                          setCorrActive(true);
                        }}
                        className="text-xs text-[var(--mute)] hover:text-[var(--ink)] cursor-pointer"
                      >
                        Cancel Edit
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-[var(--mute)]">
                    AI কোনো প্রশ্নের ভুল উত্তর দিলে এখানে প্রশ্ন ও সঠিক উত্তর সেভ করুন। AI পরের বার থেকেই এই সঠিক উত্তরটি অনুসরণ করবে।
                  </p>

                  <label className="block text-xs font-semibold space-y-1">
                    <span>Question / Topic</span>
                    <input
                      required
                      maxLength={400}
                      value={corrQuestion}
                      onChange={(e) => setCorrQuestion(e.target.value)}
                      placeholder="যেমন: বিকাশ পার্সোনাল নম্বর কোনটা? বা সার্টিফিকেট পাব কি?"
                      className="w-full px-3 py-2 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-sm font-normal"
                    />
                  </label>

                  <label className="block text-xs font-semibold space-y-1">
                    <span>Exact Correct Answer</span>
                    <textarea
                      required
                      maxLength={2000}
                      value={corrAnswer}
                      onChange={(e) => setCorrAnswer(e.target.value)}
                      placeholder="AI যেভাবে উত্তর দিবে সেই সঠিক তথ্যটি এখানে লিখুন..."
                      className="w-full min-h-[96px] px-3 py-2 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-sm font-normal"
                    />
                  </label>

                  <div className="flex items-center justify-between gap-3">
                    <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={corrActive}
                        onChange={(e) => setCorrActive(e.target.checked)}
                        className="accent-[var(--red)]"
                      />
                      <span>Active Rule</span>
                    </label>
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-[var(--red)] hover:bg-[var(--red-d)] text-white text-xs font-semibold cursor-pointer"
                    >
                      {corrEditingId ? 'Update Correction' : 'Add Correction Rule'}
                    </button>
                  </div>
                </form>

                {/* Corrections List */}
                <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
                  <div className="text-xs font-semibold text-[var(--mute)]">
                    Saved Corrections ({aiCorrections.length})
                  </div>
                  {aiCorrections.length === 0 ? (
                    <div className="text-xs text-[var(--mute)] py-4 text-center border border-dashed border-[var(--line)] rounded-xl">
                      এখনো কোনো সংশোধন যোগ করা হয়নি।
                    </div>
                  ) : (
                    aiCorrections.map((c) => (
                      <div
                        key={c.id}
                        className="p-3 rounded-xl bg-[var(--bg)] border border-[var(--line)] space-y-1.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="text-xs font-bold text-[var(--ink)]">{c.question}</div>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                              c.active
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : 'bg-neutral-500/15 text-[var(--mute)]'
                            }`}
                          >
                            {c.active ? 'Active' : 'Paused'}
                          </span>
                        </div>
                        <div className="text-xs text-[var(--mute)] whitespace-pre-line">{c.answer}</div>
                        <div className="flex items-center gap-3 pt-1 text-[11px] font-semibold">
                          <button
                            type="button"
                            onClick={() => {
                              setCorrEditingId(c.id);
                              setCorrQuestion(c.question);
                              setCorrAnswer(c.answer);
                              setCorrActive(c.active);
                            }}
                            className="text-[var(--red)] hover:underline cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void saveAiCorrection({
                                id: c.id,
                                question: c.question,
                                answer: c.answer,
                                active: !c.active,
                              })
                            }
                            className="text-[var(--ink)] hover:underline cursor-pointer"
                          >
                            {c.active ? 'Pause' : 'Activate'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteAiCorrection(c.id)}
                            className="text-red-600 hover:underline cursor-pointer ml-auto"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* Card 3: Live Admin Test Sandbox */}
            <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-6 space-y-4">
              <div>
                <h3 className="font-bold text-base flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[var(--red)]" />
                  <span>Live Admin Test Sandbox</span>
                </h3>
                <p className="text-xs text-[var(--mute)] mt-0.5">
                  ভিজিটরদের মতো প্রশ্ন করে দেখুন AI লাইভ ক্যাটালগ ও আপনার নতুন Corrections অনুযায়ী ঠিক উত্তর দিচ্ছে কি না।
                </p>
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const q = sandboxPrompt.trim();
                  if (!q || sandboxLoading) return;
                  setSandboxLoading(true);
                  try {
                    const payload = JSON.stringify({
                      message: q,
                      refreshContext: true,
                      currentPath: '/',
                    });
                    let resp = await fetch('/api/ai-chat', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: payload,
                    });
                    if (resp.status === 503) {
                      await new Promise((resolve) => setTimeout(resolve, 1000));
                      resp = await fetch('/api/ai-chat', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: payload,
                      });
                    }
                    const data = (await resp.json().catch(() => ({}))) as {
                      reply?: string;
                      recommendedProductIds?: string[];
                      error?: string;
                    };
                    setSandboxResults((prev) => [
                      {
                        id: `sb_${Date.now().toString(36)}`,
                        question: q,
                        answer: data.reply || '',
                        recommendedIds: Array.isArray(data.recommendedProductIds)
                          ? data.recommendedProductIds
                          : [],
                        error: !resp.ok || !data.reply ? data.error || `AI উত্তর দিতে পারেনি (HTTP ${resp.status})।` : undefined,
                      },
                      ...prev,
                    ]);
                    setSandboxPrompt('');
                  } catch {
                    setSandboxResults((prev) => [
                      {
                        id: `sb_${Date.now().toString(36)}`,
                        question: q,
                        answer: '',
                        recommendedIds: [],
                        error: 'সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।',
                      },
                      ...prev,
                    ]);
                  } finally {
                    setSandboxLoading(false);
                  }
                }}
                className="flex flex-col sm:flex-row gap-2.5"
              >
                <input
                  value={sandboxPrompt}
                  maxLength={500}
                  onChange={(e) => setSandboxPrompt(e.target.value)}
                  placeholder="টেস্ট প্রশ্ন লিখুন (যেমন: ফ্রি কোনো eBook আছে?)"
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-sm"
                />
                <button
                  type="submit"
                  disabled={sandboxLoading || !sandboxPrompt.trim()}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--red)] hover:bg-[var(--red-d)] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer shrink-0"
                >
                  <Send className="w-4 h-4" />
                  <span>{sandboxLoading ? 'Testing...' : 'Test AI Now'}</span>
                </button>
              </form>

              {sandboxResults.length > 0 && (
                <div className="space-y-3">
                  {sandboxResults.map((res) => (
                    <div
                      key={res.id}
                      className="p-4 rounded-xl bg-[var(--bg)] border border-[var(--line)] space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-xs font-bold text-[var(--ink)]">প্রশ্ন: {res.question}</div>
                        {!res.error && (
                          <button
                            type="button"
                            onClick={() => {
                              setCorrEditingId(undefined);
                              setCorrQuestion(res.question);
                              setCorrAnswer(res.answer);
                              setCorrActive(true);
                              corrFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                              showToast('উত্তরটি Fix ফর্মে লোড করা হয়েছে — সংশোধন করে সেভ করুন');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--soft)] text-[var(--red)] text-[11px] font-bold hover:opacity-90 cursor-pointer shrink-0"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Fix This Answer</span>
                          </button>
                        )}
                      </div>
                      {res.error ? (
                        <div className="flex items-center gap-2 text-xs text-red-600">
                          <AlertCircle className="w-4 h-4 shrink-0" />
                          <span>{res.error}</span>
                        </div>
                      ) : (
                        <div className="text-xs text-[var(--mute)] whitespace-pre-line leading-relaxed">
                          {res.answer}
                        </div>
                      )}
                      {res.recommendedIds.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {res.recommendedIds.map((pid) => {
                            const prod = products.find((p) => p.id === pid);
                            return (
                              <span
                                key={pid}
                                className="text-[11px] px-2.5 py-0.5 rounded-full bg-[var(--card)] border border-[var(--line)] font-medium"
                              >
                                {prod ? prod.title : `Product #${pid}`}
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Card 4: Recent Student AI Chat Logs */}
            <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <h3 className="font-bold text-base">Recent Student AI Chat Logs</h3>
                  <p className="text-xs text-[var(--mute)]">
                    লগইন করা শিক্ষার্থীরা AI-কে কী প্রশ্ন করেছে এবং AI কী উত্তর দিয়েছে তা এখান থেকে দেখে ভুল থাকলে “Fix This Answer” করুন।
                  </p>
                </div>
                <span className="text-xs font-semibold text-[var(--mute)]">
                  {unresolvedAiLogsCount} Unreviewed
                </span>
              </div>

              {aiChatLogs.length === 0 ? (
                <div className="py-8 text-center text-sm text-[var(--mute)] border border-dashed border-[var(--line)] rounded-xl">
                  এখনো কোনো স্টুডেন্ট AI চ্যাট লগ তৈরি হয়নি।
                </div>
              ) : (
                <div className="space-y-3">
                  {aiChatLogs.map((logItem) => (
                    <div
                      key={logItem.id}
                      className="p-4 rounded-xl bg-[var(--bg)] border border-[var(--line)] space-y-2"
                    >
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-bold text-[var(--ink)]">{logItem.userName}</span>
                          <span className="text-[var(--mute)] font-mono-num">
                            {new Date(logItem.createdAtMs).toLocaleString('en-GB')}
                          </span>
                          {logItem.resolved && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-semibold">
                              <CheckCircle2 className="w-3 h-3" />
                              Reviewed
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setCorrEditingId(undefined);
                              setCorrQuestion(logItem.question);
                              setCorrAnswer(logItem.answer);
                              setCorrActive(true);
                              if (!logItem.resolved) {
                                void markAiChatLogResolved(logItem.id, true);
                              }
                              corrFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                              showToast('প্রশ্ন ও উত্তরটি Fix ফর্মে লোড হয়েছে');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--soft)] text-[var(--red)] text-[11px] font-bold hover:opacity-90 cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Fix This Answer</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void markAiChatLogResolved(logItem.id, !logItem.resolved)}
                            className="px-2.5 py-1 rounded-lg border border-[var(--line)] text-[11px] font-semibold hover:border-[var(--ink)] cursor-pointer"
                          >
                            {logItem.resolved ? 'Mark Unreviewed' : 'Mark Reviewed'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteAiChatLog(logItem.id)}
                            aria-label="Delete chat log"
                            className="p-1.5 rounded-lg text-red-600 hover:bg-red-500/10 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="text-xs font-semibold text-[var(--ink)]">
                        প্রশ্ন: {logItem.question}
                      </div>
                      <div className="text-xs text-[var(--mute)] whitespace-pre-line leading-relaxed">
                        AI উত্তর: {logItem.answer}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'set' && (
          <div className="space-y-6 max-w-3xl">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await saveSiteConfig(siteDraft);
              }}
              className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-6 space-y-4"
            >
              <h3 className="font-bold text-base">Brand &amp; Payment Settings</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="text-xs font-semibold space-y-1">
                  <span>Site Name</span>
                  <input
                    value={siteDraft.sn}
                    onChange={(e) => setSiteDraft({ ...siteDraft, sn: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-sm font-normal"
                  />
                </label>
                <label className="text-xs font-semibold space-y-1">
                  <span>Brand Accent Color (#rrggbb)</span>
                  <input
                    value={siteDraft.color}
                    onChange={(e) => setSiteDraft({ ...siteDraft, color: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-sm font-normal"
                  />
                </label>
                <label className="text-xs font-semibold space-y-1">
                  <span>Currency Symbol</span>
                  <input
                    value={siteDraft.cur}
                    onChange={(e) => setSiteDraft({ ...siteDraft, cur: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-sm font-normal"
                  />
                </label>
                <label className="text-xs font-semibold space-y-1">
                  <span>Gateway Fee (%)</span>
                  <input
                    type="number"
                    step="0.1"
                    min={0}
                    value={siteDraft.fee}
                    onChange={(e) => setSiteDraft({ ...siteDraft, fee: Number(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-sm font-normal"
                  />
                </label>
                <label className="text-xs font-semibold space-y-1 sm:col-span-2">
                  <span>Brand Logo URL (optional)</span>
                  <div className="flex items-center gap-2.5">
                    <span className="w-9 h-9 rounded-xl overflow-hidden bg-[#ff3b00] ring-1 ring-black/10 dark:ring-white/15 shrink-0">
                      <img
                        src={siteDraft.logo || BRAND_LOGO_IMG}
                        alt="Brand logo preview"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </span>
                    <input
                      value={siteDraft.logo}
                      onChange={(e) => setSiteDraft({ ...siteDraft, logo: e.target.value })}
                      placeholder={BRAND_LOGO_IMG}
                      className="flex-1 px-3 py-2 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-sm font-normal"
                    />
                    <button
                      type="button"
                      onClick={() => setSiteDraft({ ...siteDraft, logo: BRAND_LOGO_IMG })}
                      className="px-3 py-2 rounded-lg border border-[var(--line)] hover:border-[var(--red)] text-xs font-semibold shrink-0 cursor-pointer"
                    >
                      Default
                    </button>
                  </div>
                </label>
              </div>
              <label className="block text-xs font-semibold space-y-1">
                <span>Manual Payment Instructions</span>
                <textarea
                  value={siteDraft.payinfo}
                  onChange={(e) => setSiteDraft({ ...siteDraft, payinfo: e.target.value })}
                  className="w-full min-h-[90px] px-3 py-2 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-sm font-normal"
                />
              </label>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-[var(--red)] text-white text-sm font-semibold cursor-pointer"
              >
                Save Settings
              </button>
            </form>

            <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-6 space-y-3">
              <h3 className="font-bold text-base flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-[var(--red)]" />
                <span>Payment Gateway Integration Status</span>
              </h3>
              <div className="text-sm flex justify-between py-2 border-b border-[var(--line)]">
                <span>Built-in Express Signed Sandbox Gateway (bKash / Nagad / Rocket / Card)</span>
                <span className="text-emerald-600 font-semibold">Active</span>
              </div>
              <div className="text-sm flex justify-between py-2">
                <span>Live SSLCommerz Merchant API (via SSLCOMMERZ_STORE_ID env)</span>
                <span className="text-[var(--mute)] font-medium">Ready for Env Keys</span>
              </div>
            </div>
          </div>
        )}

        {/* ACTIVITY LOG TAB */}
        {tab === 'log' && (
          <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-5 divide-y divide-[var(--line)]">
            {logs.map((l) => (
              <div key={l.id} className="py-3 flex items-center justify-between text-sm">
                <span>{l.action}</span>
                <span className="text-xs text-[var(--mute)] font-mono-num">
                  {new Date(l.createdAtMs).toLocaleString('en-GB')}
                </span>
              </div>
            ))}
            {logs.length === 0 && <div className="py-8 text-center text-[var(--mute)]">No activity recorded yet.</div>}
          </div>
        )}
      </div>
    </div>
  );
};
