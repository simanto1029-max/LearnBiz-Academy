import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BarChart3,
  BookOpen,
  Bot,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  DollarSign,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  Film,
  GraduationCap,
  HelpCircle,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  Link2,
  LogOut,
  Megaphone,
  Menu,
  Moon,
  Package,
  PlayCircle,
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
import { AiConfig, CourseLesson, CourseModule, OrderStatus, Product, ProductFAQ, ProductType, SiteConfig } from '../types';
import {
  formatFileSizeLabel,
  isFirestoreFileUrl,
  MAX_DIGITAL_FILE_BYTES,
  uploadFirestoreDigitalFile,
} from '../utils/media';
import { PREMIUM_EASE } from './MotionPrimitives';

type AdminTab = 'dash' | 'items' | 'ord' | 'cp' | 'fin' | 'stu' | 'con' | 'rev' | 'ann' | 'ai' | 'set' | 'log';

function compressImageFile(file: File, maxWidth = 800): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const w = Math.min(maxWidth, img.width);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = (img.height * w) / img.width;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.onerror = reject;
      img.src = String(reader.result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function parseCurriculumText(raw: string) {
  const modules: Product['modules'] = [];
  raw.split('\n').forEach((line, idx) => {
    const l = line.trim();
    if (!l) return;
    if (l.startsWith('#')) {
      const parts = l.replace(/^#\s*/, '').split('|');
      modules.push({ title: parts[0].trim(), badge: (parts[1] || '').trim(), lessons: [] });
    } else {
      if (!modules.length) modules.push({ title: 'মডিউল ১', badge: '', lessons: [] });
      const parts = l.split('|');
      const mIdx = modules.length;
      modules[mIdx - 1].lessons.push({
        id: `lesson_${mIdx}_${idx}_${Date.now().toString(36).slice(-3)}`,
        title: parts[0].trim(),
        duration: Number(parts[1] || 0) || 15,
        preview: mIdx === 1 && modules[0].lessons.length === 0,
      });
    }
  });
  return modules;
}

function curriculumToText(modules: Product['modules']) {
  return modules
    .map(
      (m) =>
        `# ${m.title}${m.badge ? ` | ${m.badge}` : ''}\n${m.lessons
          .map((l) => `${l.title} | ${l.duration || 0}`)
          .join('\n')}`
    )
    .join('\n');
}

export const AdminDashboard: React.FC = () => {
  const {
    user,
    isAdmin,
    authReady,
    theme,
    toggleTheme,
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

  const [tab, setTab] = useState<AdminTab>('dash');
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
  const [studentQuery, setStudentQuery] = useState('');
  const [editing, setEditing] = useState<Product | null>(null);
  const [fileUploadPct, setFileUploadPct] = useState<number | null>(null);
  const [fileUploadError, setFileUploadError] = useState('');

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

  // Product editor state
  const [outText, setOutText] = useState('');
  const [showBulkCur, setShowBulkCur] = useState(false);
  const [curText, setCurText] = useState('');
  const [prevPaidPrice, setPrevPaidPrice] = useState<number>(1999);
  const [thumbBroken, setThumbBroken] = useState(false);
  const [thumbDragOver, setThumbDragOver] = useState(false);

  const openEditor = (prod: Product) => {
    setEditing({
      ...prod,
      sections: { ...prod.sections },
      faq: prod.faq ? prod.faq.map((f) => ({ ...f })) : [],
      modules: prod.modules
        ? prod.modules.map((m) => ({
            ...m,
            lessons: m.lessons.map((l) => ({ ...l })),
          }))
        : [],
    });
    setPrevPaidPrice(prod.price > 0 ? prod.price : 999);
    setThumbBroken(false);
    setThumbDragOver(false);
    setCurText(curriculumToText(prod.modules || []));
    setOutText((prod.outcomes || []).join('\n'));
    setShowBulkCur(false);
    setTab('items');
  };

  const openNewProduct = () => {
    const fresh: Product = {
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
    };
    openEditor(fresh);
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
        .map((p) => ({ kind: 'Product', label: p.title, action: () => { setProdQuery(p.title); setTab('items'); setGlobalSearch(''); } })),
      ...students
        .filter((s) => `${s.displayName} ${s.email}`.toLowerCase().includes(q))
        .slice(0, 3)
        .map((s) => ({ kind: 'Student', label: `${s.displayName} · ${s.email}`, action: () => { setStudentQuery(s.email); setTab('stu'); setGlobalSearch(''); } })),
      ...orders
        .filter((o) => `${o.id} ${o.userName} ${o.userEmail}`.toLowerCase().includes(q))
        .slice(0, 3)
        .map((o) => ({ kind: 'Order', label: `${o.id} · ${o.userName}`, action: () => { setOrderQuery(o.id); setTab('ord'); setGlobalSearch(''); } })),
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

  const handleSaveProductForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const next: Product = {
      ...editing,
      modules: editing.modules.map((m) => ({
        ...m,
        lessons: m.lessons.filter((l) => l.title.trim()),
      })),
      faq: editing.faq.filter((f) => f.q.trim() && f.a.trim()),
      outcomes: outText
        .split('\n')
        .map((x) => x.trim())
        .filter(Boolean),
    };
    await saveProduct(next);
    setEditing(null);
  };

  const handleCopyCsv = (rows: string[][]) => {
    const csv = rows
      .map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
    navigator.clipboard?.writeText(csv);
    showToast('CSV কপি হয়েছে');
  };

  const renderAdminSidebarInner = (isDrawer = false) => (
    <>
      <div className="flex items-center justify-between gap-2 pb-4 border-b border-white/10 shrink-0">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            setMobileMenuOpen(false);
            navigate('/');
          }}
          className="flex items-center gap-2.5 text-white font-display font-bold text-lg px-1"
        >
          <span className="w-8 h-8 rounded-lg overflow-hidden bg-[#ff3b00] ring-1 ring-white/15 shadow-[0_6px_14px_-4px_rgba(255,59,0,0.45)] shrink-0">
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
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/15 text-white grid place-items-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="flex flex-col gap-1 flex-1 overflow-y-auto pr-0.5">
        {navGroups.map((g) => (
          <React.Fragment key={g.group}>
            <div className="text-[11px] uppercase tracking-wider text-neutral-500 px-3 pt-3 pb-1">
              {g.group}
            </div>
            {g.items.map((item) => {
              const active = tab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setTab(item.key);
                    setEditing(null);
                    setMobileMenuOpen(false);
                    if (item.key === 'con' || item.key === 'set' || item.key === 'ann') {
                      setSiteDraft(site);
                      setFaqDraftText(site.faq.map((q) => `${q.q} | ${q.a}`).join('\n'));
                    }
                    if (item.key === 'ai') {
                      setAiDraft(aiConfig);
                      setAiPromptsText((aiConfig.suggestedPrompts || []).join('\n'));
                    }
                  }}
                  className={`min-h-[42px] flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                    active
                      ? 'bg-gradient-to-r from-[var(--red)] to-[#ff5c1a] text-white'
                      : 'text-[#b8b3af] hover:bg-[#1b1b21] hover:text-white'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                  {item.badge ? (
                    <span className="ml-auto px-2 py-0.5 rounded-full bg-white text-[#101014] text-[11px] font-bold tabular-nums">
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </React.Fragment>
        ))}
      </div>

      <div className="flex flex-col gap-1.5 pt-3 border-t border-white/10 shrink-0">
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            navigate('/dashboard');
          }}
          className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-[#b8b3af] hover:bg-[#1b1b21] hover:text-white transition-colors cursor-pointer"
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
          className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-[#b8b3af] hover:bg-[#1b1b21] hover:text-white transition-colors cursor-pointer"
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
          className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-[#b8b3af] hover:bg-[#1b1b21] hover:text-white transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Logout</span>
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-[260px_1fr] bg-[#f6f7f9] dark:bg-[var(--bg)] text-[var(--ink)]">
      {/* Mobile Top Menu Bar (Matches PC Sidebar Navigation on Phone) */}
      <div className="lg:hidden sticky top-0 z-30 bg-[#101014] text-white border-b border-white/10 px-4 h-14 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open admin menu"
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/15 text-white grid place-items-center cursor-pointer shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>

          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              navigate('/');
            }}
            className="flex items-center gap-2 font-display font-bold text-base truncate"
          >
            <span className="w-7 h-7 rounded-lg overflow-hidden bg-[#ff3b00] ring-1 ring-white/15 shrink-0">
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
            className="px-2.5 py-1.5 rounded-lg bg-white/10 text-white text-xs font-semibold cursor-pointer"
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

      {/* Mobile Slide-Over Dark Sidebar Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs lg:hidden"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.25, ease: PREMIUM_EASE }}
              className="fixed inset-y-0 left-0 z-50 w-[275px] max-w-[85vw] bg-[#101014] text-[#c9c5c1] p-4 flex flex-col gap-3 shadow-2xl lg:hidden"
            >
              {renderAdminSidebarInner(true)}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col bg-[#101014] text-[#c9c5c1] p-4 lg:sticky lg:top-0 lg:h-screen overflow-y-auto gap-3">
        {renderAdminSidebarInner(false)}
      </aside>

      {/* Main Content */}
      <div className="min-w-0 px-4 md:px-7 pb-16">
        {/* Sticky Admin Top Bar */}
        <div className="sticky top-14 lg:top-0 z-20 bg-[#f6f7f9]/95 dark:bg-[var(--bg)]/95 backdrop-blur-md border-b border-[var(--line)] py-3.5 mb-6 flex flex-wrap items-center gap-3">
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
                  onClick={() => setTab('ord')}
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
              <form onSubmit={handleSaveProductForm} className="space-y-6">
                {/* Sticky Studio Top Bar */}
                <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => setEditing(null)}
                      aria-label="Back to products"
                      className="w-9 h-9 rounded-xl border border-[var(--line)] hover:border-[var(--red)] bg-[var(--bg)] grid place-items-center text-[var(--ink)] shrink-0 cursor-pointer transition-colors"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-[var(--mute)]">
                        <span className="font-semibold text-[var(--red)] uppercase tracking-wider">
                          {editing.type}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className={editing.price <= 0 ? 'font-bold text-[var(--red)]' : 'tabular-nums'}>
                          {editing.price <= 0 ? 'Free' : formatPrice(editing.price)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{editing.published ? 'Published' : 'Draft'}</span>
                      </div>
                      <h2 className="text-lg sm:text-xl font-bold text-[var(--ink)] truncate">
                        {editing.title ? editing.title : 'Create New Program'}
                      </h2>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    {products.some((p) => p.id === editing.id) && (
                      <button
                        type="button"
                        onClick={() => navigate(editing.type === 'ebook' ? `/ebook/${editing.id}` : `/course/${editing.id}`)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--line)] hover:border-[var(--red)] bg-[var(--bg)] text-xs font-semibold text-[var(--ink)] cursor-pointer transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5 text-[var(--red)]" />
                        <span>Preview</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setEditing(null)}
                      className="px-3.5 py-2 rounded-xl border border-[var(--line)] hover:bg-[var(--bg)] text-xs font-semibold text-[var(--mute)] cursor-pointer transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 px-4 sm:px-5 py-2 rounded-xl bg-[var(--red)] hover:bg-[var(--red-d)] text-white text-xs sm:text-sm font-bold cursor-pointer transition-colors shadow-[0_10px_22px_-10px_rgba(255,59,0,0.6)]"
                    >
                      <Check className="w-4 h-4" />
                      <span>Save Product</span>
                    </button>
                  </div>
                </div>

                {/* 2-Column Studio Workspace */}
                <div className="grid grid-cols-1 xl:grid-cols-[1fr_360px] gap-6 items-start">
                  {/* LEFT PRIMARY COLUMN */}
                  <div className="space-y-6 min-w-0">
                    {/* 1. Program Type & Core Information */}
                    <section className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-5 sm:p-6 space-y-5">
                      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--line)]">
                        <div>
                          <h3 className="font-bold text-base text-[var(--ink)]">Program Details</h3>
                          <p className="text-xs text-[var(--mute)] mt-0.5">
                            Choose format, title, summary, and instructor credentials.
                          </p>
                        </div>
                      </div>

                      {/* Interactive Format Selector */}
                      <div className="space-y-1.5">
                        <span className="text-xs font-semibold text-[var(--ink)]">Product Format</span>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                          {(
                            [
                              {
                                id: 'course' as ProductType,
                                title: 'Video Course',
                                sub: 'Recorded modules',
                                badge: 'FULL COURSE, RECORDED',
                                icon: <PlayCircle className="w-4 h-4" />,
                              },
                              {
                                id: 'master' as ProductType,
                                title: 'Masterclass',
                                sub: 'Deep-dive series',
                                badge: 'MASTERCLASS, LIVE RECORDED',
                                icon: <Film className="w-4 h-4" />,
                              },
                              {
                                id: 'ebook' as ProductType,
                                title: 'eBook / PDF',
                                sub: 'Digital book & guide',
                                badge: 'EBOOK EDITION, PDF DOWNLOAD',
                                icon: <BookOpen className="w-4 h-4" />,
                              },
                              {
                                id: 'template' as ProductType,
                                title: 'Template / Kit',
                                sub: 'ZIP & resource pack',
                                badge: 'PRO TEMPLATES, ZIP BUNDLE',
                                icon: <Layers className="w-4 h-4" />,
                              },
                            ] as const
                          ).map((opt) => {
                            const selected = editing.type === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() =>
                                  setEditing({
                                    ...editing,
                                    type: opt.id,
                                    badges: editing.title ? editing.badges : opt.badge,
                                  })
                                }
                                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                                  selected
                                    ? 'border-[var(--red)] bg-[var(--soft)]/70 text-[var(--ink)]'
                                    : 'border-[var(--line)] bg-[var(--bg)] text-[var(--mute)] hover:border-[var(--red)]/40 hover:text-[var(--ink)]'
                                }`}
                              >
                                <div className={`mb-1.5 ${selected ? 'text-[var(--red)]' : ''}`}>{opt.icon}</div>
                                <div className="text-xs font-bold text-[var(--ink)]">{opt.title}</div>
                                <div className="text-[11px] text-[var(--mute)] leading-tight mt-0.5">{opt.sub}</div>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="space-y-4">
                        <label className="block text-xs font-semibold space-y-1.5">
                          <span>Program Title *</span>
                          <input
                            required
                            value={editing.title}
                            onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                            placeholder="e.g. Digital Marketing & Funnel Mastery"
                            className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-sm font-medium focus:outline-none focus:border-[var(--red)]"
                          />
                        </label>

                        <label className="block text-xs font-semibold space-y-1.5">
                          <span>Summary / Short Description</span>
                          <textarea
                            value={editing.desc}
                            onChange={(e) => setEditing({ ...editing, desc: e.target.value })}
                            placeholder="Describe what students or readers will learn and achieve..."
                            className="w-full min-h-[88px] px-3.5 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-sm font-normal focus:outline-none focus:border-[var(--red)]"
                          />
                        </label>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <label className="text-xs font-semibold space-y-1.5">
                            <span>Instructor / Author</span>
                            <input
                              value={editing.who}
                              onChange={(e) => setEditing({ ...editing, who: e.target.value })}
                              placeholder="e.g. সিমান্ত রহমান"
                              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-sm font-normal focus:outline-none focus:border-[var(--red)]"
                            />
                          </label>

                          <label className="text-xs font-semibold space-y-1.5">
                            <span>Size / Duration Label</span>
                            <input
                              value={editing.size}
                              onChange={(e) => setEditing({ ...editing, size: e.target.value })}
                              placeholder="e.g. ১২+ ঘণ্টা ভিডিও or ১৪৮ পৃষ্ঠা PDF"
                              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-sm font-normal focus:outline-none focus:border-[var(--red)]"
                            />
                          </label>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <label className="text-xs font-semibold space-y-1.5">
                            <span>Card Badges (comma separated, max 2)</span>
                            <input
                              value={editing.badges}
                              onChange={(e) => setEditing({ ...editing, badges: e.target.value })}
                              placeholder="FULL COURSE, RECORDED"
                              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-sm font-normal focus:outline-none focus:border-[var(--red)]"
                            />
                          </label>

                          <div className="grid grid-cols-2 gap-3">
                            <label className="text-xs font-semibold space-y-1.5">
                              <span>Skill Level</span>
                              <input
                                value={editing.level}
                                onChange={(e) => setEditing({ ...editing, level: e.target.value })}
                                placeholder="সব লেভেল"
                                className="w-full px-3 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-sm font-normal focus:outline-none focus:border-[var(--red)]"
                              />
                            </label>
                            <label className="text-xs font-semibold space-y-1.5">
                              <span>Language</span>
                              <input
                                value={editing.lang}
                                onChange={(e) => setEditing({ ...editing, lang: e.target.value })}
                                placeholder="বাংলা"
                                className="w-full px-3 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-sm font-normal focus:outline-none focus:border-[var(--red)]"
                              />
                            </label>
                          </div>
                        </div>
                      </div>
                    </section>

                    {/* 2. Pricing, FREE Access Mode & Offer Timer */}
                    <section className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-5 sm:p-6 space-y-5">
                      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--line)]">
                        <div>
                          <h3 className="font-bold text-base text-[var(--ink)]">Pricing &amp; Free Access</h3>
                          <p className="text-xs text-[var(--mute)] mt-0.5">
                            Enable Free mode to let visitors read, watch, or download without login or payment.
                          </p>
                        </div>

                        <button
                          type="button"
                          role="switch"
                          aria-checked={editing.price <= 0}
                          onClick={() => {
                            if (editing.price <= 0) {
                              setEditing({ ...editing, price: prevPaidPrice > 0 ? prevPaidPrice : 999 });
                            } else {
                              setPrevPaidPrice(editing.price);
                              setEditing({ ...editing, price: 0 });
                            }
                          }}
                          className={`inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                            editing.price <= 0
                              ? 'border-emerald-500/50 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                              : 'border-[var(--line)] bg-[var(--bg)] text-[var(--ink)] hover:border-[var(--red)]'
                          }`}
                        >
                          <span
                            className={`w-8 h-4.5 rounded-full relative transition-colors ${
                              editing.price <= 0 ? 'bg-emerald-600' : 'bg-neutral-300 dark:bg-neutral-700'
                            }`}
                          >
                            <span
                              className={`absolute top-0.5 w-3.5 h-3.5 rounded-full bg-white transition-transform ${
                                editing.price <= 0 ? 'translate-x-4' : 'translate-x-0.5'
                              }`}
                            />
                          </span>
                          <span>{editing.price <= 0 ? 'Free Product Enabled' : 'Make Product Free'}</span>
                        </button>
                      </div>

                      {editing.price <= 0 && (
                        <div className="px-4 py-3 rounded-xl bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2.5">
                          <ShieldCheck className="w-4 h-4 shrink-0" />
                          <span>
                            <strong>Free Mode Active:</strong> Storefront price will show as <strong>Free</strong> and clicking &ldquo;এখনই সংগ্রহ করুন&rdquo; opens instant download/view without requiring login or checkout.
                          </span>
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <label className="text-xs font-semibold space-y-1.5">
                          <span>Sale Price ({site.cur})</span>
                          <div className="relative">
                            <input
                              type="number"
                              min={0}
                              required
                              disabled={editing.price <= 0}
                              value={editing.price}
                              onChange={(e) => {
                                const v = Math.max(0, Number(e.target.value) || 0);
                                if (v > 0) setPrevPaidPrice(v);
                                setEditing({ ...editing, price: v });
                              }}
                              className={`w-full px-3.5 py-2.5 rounded-xl border border-[var(--line)] text-sm font-semibold tabular-nums focus:outline-none focus:border-[var(--red)] ${
                                editing.price <= 0 ? 'bg-[var(--bg)]/60 text-[var(--mute)]' : 'bg-[var(--bg)]'
                              }`}
                            />
                            {editing.price <= 0 && (
                              <span className="absolute right-3 top-2.5 text-xs font-extrabold text-[var(--red)]">
                                Free
                              </span>
                            )}
                          </div>
                        </label>

                        <label className="text-xs font-semibold space-y-1.5">
                          <span>Regular / Old Price (optional)</span>
                          <input
                            type="number"
                            min={0}
                            value={editing.oldPrice ?? ''}
                            onChange={(e) =>
                              setEditing({ ...editing, oldPrice: e.target.value ? Number(e.target.value) : null })
                            }
                            placeholder="e.g. 1499"
                            className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-sm font-normal tabular-nums focus:outline-none focus:border-[var(--red)]"
                          />
                        </label>

                        <div className="text-xs font-semibold space-y-1.5">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-[var(--red)]" /> Offer Countdown
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditing({ ...editing, offerEnd: Date.now() + 3 * 86400 * 1000 })}
                              className="flex-1 px-2.5 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-xs font-semibold hover:border-[var(--red)] cursor-pointer"
                            >
                              +3d
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditing({ ...editing, offerEnd: Date.now() + 7 * 86400 * 1000 })}
                              className="flex-1 px-2.5 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-xs font-semibold hover:border-[var(--red)] cursor-pointer"
                            >
                              +7d
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditing({ ...editing, offerEnd: null })}
                              className="px-2.5 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-xs text-[var(--mute)] hover:text-[var(--ink)] cursor-pointer"
                            >
                              Clear
                            </button>
                          </div>
                        </div>
                      </div>
                    </section>

                    {/* 3. Digital File / PDF Delivery Manager */}
                    <section className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-5 sm:p-6 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--line)]">
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-xl bg-[var(--soft)] text-[var(--red)] grid place-items-center shrink-0">
                            <FileText className="w-4 h-4" />
                          </div>
                          <div>
                            <h3 className="font-bold text-base text-[var(--ink)]">Digital File / PDF Delivery</h3>
                            <p className="text-xs text-[var(--mute)]">
                              Attach an eBook PDF, ZIP template bundle, or bonus workbook link.
                            </p>
                          </div>
                        </div>
                        {editing.fileUrl ? (
                          <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">File Attached Ready</span>
                        ) : (
                          <span className="text-xs text-[var(--mute)]">No file linked</span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <label className="text-xs font-semibold space-y-1.5">
                          <span>Download File Name</span>
                          <input
                            value={editing.fileName || ''}
                            onChange={(e) => setEditing({ ...editing, fileName: e.target.value })}
                            placeholder="e.g. 60-Day-Business-Playbook.pdf"
                            className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-sm font-normal focus:outline-none focus:border-[var(--red)]"
                          />
                        </label>

                        <label className="text-xs font-semibold space-y-1.5">
                          <span>Google Drive / Cloud PDF / Direct URL</span>
                          <div className="relative">
                            <Link2 className="w-4 h-4 text-[var(--mute)] absolute left-3 top-3" />
                            <input
                              value={
                                editing.fileUrl?.startsWith('data:') || isFirestoreFileUrl(editing.fileUrl)
                                  ? ''
                                  : editing.fileUrl || ''
                              }
                              onChange={(e) => {
                                setFileUploadError('');
                                setEditing({ ...editing, fileUrl: e.target.value });
                              }}
                              placeholder={
                                isFirestoreFileUrl(editing.fileUrl)
                                  ? 'Uploaded to Cloud Storage (or paste external URL to replace)'
                                  : 'https://drive.google.com/file/d/... or https://.../book.pdf'
                              }
                              className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-sm font-normal focus:outline-none focus:border-[var(--red)]"
                            />
                          </div>
                        </label>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        <label
                          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-dashed border-[var(--line)] bg-[var(--bg)] hover:border-[var(--red)] text-xs font-semibold transition-colors ${
                            fileUploadPct !== null ? 'opacity-65 cursor-wait' : 'cursor-pointer'
                          }`}
                        >
                          <Upload className="w-4 h-4 text-[var(--red)]" />
                          <span>
                            {fileUploadPct !== null
                              ? `Uploading PDF / ZIP... ${fileUploadPct}%`
                              : 'Upload PDF / ZIP directly (Max 25 MB)'}
                          </span>
                          <input
                            type="file"
                            accept=".pdf,.zip,.txt,.doc,.docx"
                            disabled={fileUploadPct !== null}
                            className="hidden"
                            onChange={async (e) => {
                              const inputEl = e.currentTarget;
                              const file = inputEl.files?.[0];
                              inputEl.value = '';
                              if (!file || !editing) return;
                              setFileUploadError('');

                              if (file.size > MAX_DIGITAL_FILE_BYTES) {
                                const msg = `ফাইলটি ২৫ MB-এর বেশি (${formatFileSizeLabel(file.size)})। ২৫ MB-এর নিচের ফাইল দিন অথবা Google Drive লিংক পেস্ট করুন।`;
                                setFileUploadError(msg);
                                showToast(msg);
                                return;
                              }

                              try {
                                setFileUploadPct(1);
                                const uploaded = await uploadFirestoreDigitalFile({
                                  file,
                                  productId: editing.id,
                                  isFree: Number(editing.price || 0) <= 0,
                                  uploadedBy: user?.uid || 'admin',
                                  onProgress: (pct) => setFileUploadPct(pct),
                                });
                                setEditing((prev) =>
                                  prev
                                    ? {
                                        ...prev,
                                        fileUrl: uploaded.fileUrl,
                                        fileName: uploaded.fileName,
                                        size:
                                          !prev.size || /^\d+(\.\d+)?\s*(KB|MB)$/i.test(prev.size.trim())
                                            ? uploaded.sizeLabel
                                            : prev.size,
                                      }
                                    : prev
                                );
                                showToast(`ফাইল আপলোড সম্পন্ন (${uploaded.sizeLabel}): ${uploaded.fileName}`);
                              } catch (err) {
                                const msg =
                                  err instanceof Error
                                    ? err.message
                                    : 'ফাইল আপলোড করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।';
                                setFileUploadError(msg);
                                showToast(msg);
                              } finally {
                                setFileUploadPct(null);
                              }
                            }}
                          />
                        </label>

                        {editing.fileUrl && (
                          <div className="flex items-center gap-3 text-xs">
                            <span className="text-[var(--mute)] truncate max-w-[260px] font-mono-num">
                              {isFirestoreFileUrl(editing.fileUrl)
                                ? `Cloud PDF/File Ready${editing.size ? ` · ${editing.size}` : ''}`
                                : editing.fileUrl.startsWith('data:')
                                  ? `Embedded file (${Math.round(editing.fileUrl.length / 1024)} KB)`
                                  : editing.fileUrl}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setFileUploadError('');
                                setEditing({ ...editing, fileUrl: '' });
                              }}
                              className="text-[var(--red)] font-semibold hover:underline cursor-pointer"
                            >
                              Remove
                            </button>
                          </div>
                        )}
                      </div>

                      {fileUploadPct !== null && (
                        <div className="space-y-1.5 pt-1">
                          <div className="h-2 rounded-full bg-[var(--bg)] border border-[var(--line)] overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-[var(--red)] to-[#ff5c1a] transition-all duration-200"
                              style={{ width: `${fileUploadPct}%` }}
                            />
                          </div>
                          <div className="text-[11px] text-[var(--mute)]">
                            বড় ফাইল নিরাপদভাবে ক্লাউডে সেভ হচ্ছে... দয়া করে অপেক্ষা করুন ({fileUploadPct}%)
                          </div>
                        </div>
                      )}

                      {fileUploadError && (
                        <div className="p-3 rounded-xl border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-xs text-[var(--red)]">
                          {fileUploadError}
                        </div>
                      )}
                    </section>

                    {/* 4. Visual Course Curriculum & Recorded Video Link Builder */}
                    <section className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-5 sm:p-6 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--line)]">
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-xl bg-[var(--soft)] text-[var(--red)] grid place-items-center shrink-0">
                            <Film className="w-4 h-4" />
                          </div>
                          <div>
                            <h3 className="font-bold text-base text-[var(--ink)]">Course Curriculum &amp; Videos</h3>
                            <p className="text-xs text-[var(--mute)]">
                              Organize modules and paste YouTube, Vimeo, Google Drive, or MP4 links.
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setCurText(curriculumToText(editing.modules));
                              setShowBulkCur((v) => !v);
                            }}
                            className="px-3 py-2 rounded-xl border border-[var(--line)] bg-[var(--bg)] hover:border-[var(--red)] text-xs font-semibold cursor-pointer transition-colors"
                          >
                            {showBulkCur ? 'Visual Builder' : 'Bulk Text Import'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const nextModules: CourseModule[] = [
                                ...editing.modules,
                                {
                                  title: `মডিউল ${editing.modules.length + 1}: নতুন মডিউল`,
                                  badge: '',
                                  lessons: [
                                    {
                                      id: `lesson_${Date.now().toString(36)}`,
                                      title: 'নতুন লেসন',
                                      duration: 15,
                                      preview: false,
                                      videoUrl: '',
                                      summary: '',
                                    },
                                  ],
                                },
                              ];
                              setEditing({ ...editing, modules: nextModules });
                            }}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--red)] hover:bg-[var(--red-d)] text-white text-xs font-semibold cursor-pointer transition-colors"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Add Module</span>
                          </button>
                        </div>
                      </div>

                      {showBulkCur ? (
                        <div className="space-y-3">
                          <textarea
                            value={curText}
                            onChange={(e) => setCurText(e.target.value)}
                            placeholder="# Module Name | Badge&#10;Lesson Title | 20"
                            className="w-full min-h-[160px] px-3.5 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-sm font-mono-num"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setEditing({ ...editing, modules: parseCurriculumText(curText) });
                              setShowBulkCur(false);
                              showToast('কারিকুলাম ইমপোর্ট হয়েছে — এখন প্রতিটি লেসনে ভিডিও লিংক যোগ করতে পারবেন');
                            }}
                            className="px-4 py-2 rounded-xl bg-[var(--red)] text-white text-xs font-semibold cursor-pointer"
                          >
                            Apply Bulk Text
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-4">
                          {editing.modules.length === 0 && (
                            <div className="p-6 text-center text-xs text-[var(--mute)] border border-dashed border-[var(--line)] rounded-xl bg-[var(--bg)]">
                              এখনো কোনো মডিউল যোগ করা হয়নি। ভিডিও কোর্স বা মাস্টারক্লাসের জন্য &ldquo;Add Module&rdquo; বাটনে ক্লিক করুন।
                            </div>
                          )}

                          {editing.modules.map((mod, mIdx) => (
                            <div
                              key={mIdx}
                              className="bg-[var(--bg)] border border-[var(--line)] rounded-xl p-4 space-y-3.5"
                            >
                              <div className="grid grid-cols-1 sm:grid-cols-[1fr_170px_auto] gap-2.5 items-center">
                                <input
                                  value={mod.title}
                                  onChange={(e) => {
                                    const next = [...editing.modules];
                                    next[mIdx] = { ...next[mIdx], title: e.target.value };
                                    setEditing({ ...editing, modules: next });
                                  }}
                                  placeholder="Module title"
                                  className="px-3 py-2 rounded-lg border border-[var(--line)] bg-[var(--card)] text-sm font-semibold"
                                />
                                <input
                                  value={mod.badge || ''}
                                  onChange={(e) => {
                                    const next = [...editing.modules];
                                    next[mIdx] = { ...next[mIdx], badge: e.target.value };
                                    setEditing({ ...editing, modules: next });
                                  }}
                                  placeholder="Badge (optional)"
                                  className="px-3 py-2 rounded-lg border border-[var(--line)] bg-[var(--card)] text-xs"
                                />
                                <div className="flex items-center gap-1.5 justify-end">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const next = [...editing.modules];
                                      const newLesson: CourseLesson = {
                                        id: `lesson_${mIdx + 1}_${Date.now().toString(36)}`,
                                        title: '',
                                        duration: 15,
                                        preview: false,
                                        videoUrl: '',
                                        resourceUrl: '',
                                        summary: '',
                                      };
                                      next[mIdx] = { ...next[mIdx], lessons: [...next[mIdx].lessons, newLesson] };
                                      setEditing({ ...editing, modules: next });
                                    }}
                                    className="px-2.5 py-1.5 rounded-lg border border-[var(--line)] bg-[var(--card)] hover:border-[var(--red)] text-xs font-semibold cursor-pointer"
                                  >
                                    + Lesson
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const next = editing.modules.filter((_, i) => i !== mIdx);
                                      setEditing({ ...editing, modules: next });
                                    }}
                                    aria-label="Remove module"
                                    className="p-1.5 rounded-lg text-[var(--red)] hover:bg-[var(--soft)] cursor-pointer"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </div>

                              <div className="space-y-2.5 pt-1 border-t border-[var(--line)]">
                                {mod.lessons.map((lesson, lIdx) => (
                                  <div
                                    key={lesson.id || lIdx}
                                    className="p-3 rounded-xl bg-[var(--card)] border border-[var(--line)] space-y-2"
                                  >
                                    <div className="grid grid-cols-1 sm:grid-cols-[1fr_90px_auto] gap-2 items-center">
                                      <input
                                        value={lesson.title}
                                        onChange={(e) => {
                                          const next = [...editing.modules];
                                          const lessons = [...next[mIdx].lessons];
                                          lessons[lIdx] = { ...lessons[lIdx], title: e.target.value };
                                          next[mIdx] = { ...next[mIdx], lessons };
                                          setEditing({ ...editing, modules: next });
                                        }}
                                        placeholder={`Lesson ${lIdx + 1} title`}
                                        className="px-2.5 py-1.5 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-xs font-medium"
                                      />
                                      <input
                                        type="number"
                                        min={1}
                                        value={lesson.duration}
                                        onChange={(e) => {
                                          const next = [...editing.modules];
                                          const lessons = [...next[mIdx].lessons];
                                          lessons[lIdx] = { ...lessons[lIdx], duration: Number(e.target.value) || 0 };
                                          next[mIdx] = { ...next[mIdx], lessons };
                                          setEditing({ ...editing, modules: next });
                                        }}
                                        placeholder="Mins"
                                        className="px-2.5 py-1.5 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-xs tabular-nums"
                                      />
                                      <div className="flex items-center gap-2 justify-end">
                                        <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold cursor-pointer">
                                          <input
                                            type="checkbox"
                                            checked={Boolean(lesson.preview)}
                                            onChange={(e) => {
                                              const next = [...editing.modules];
                                              const lessons = [...next[mIdx].lessons];
                                              lessons[lIdx] = { ...lessons[lIdx], preview: e.target.checked };
                                              next[mIdx] = { ...next[mIdx], lessons };
                                              setEditing({ ...editing, modules: next });
                                            }}
                                          />
                                          <span>Free Preview</span>
                                        </label>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            const next = [...editing.modules];
                                            next[mIdx] = {
                                              ...next[mIdx],
                                              lessons: next[mIdx].lessons.filter((_, i) => i !== lIdx),
                                            };
                                            setEditing({ ...editing, modules: next });
                                          }}
                                          aria-label="Remove lesson"
                                          className="p-1 text-[var(--red)] cursor-pointer"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                      <input
                                        value={lesson.videoUrl || ''}
                                        onChange={(e) => {
                                          const next = [...editing.modules];
                                          const lessons = [...next[mIdx].lessons];
                                          lessons[lIdx] = { ...lessons[lIdx], videoUrl: e.target.value };
                                          next[mIdx] = { ...next[mIdx], lessons };
                                          setEditing({ ...editing, modules: next });
                                        }}
                                        placeholder="Video Link (YouTube, Vimeo, Google Drive, or .mp4 URL)"
                                        className="px-2.5 py-1.5 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-xs"
                                      />
                                      <input
                                        value={lesson.resourceUrl || ''}
                                        onChange={(e) => {
                                          const next = [...editing.modules];
                                          const lessons = [...next[mIdx].lessons];
                                          lessons[lIdx] = { ...lessons[lIdx], resourceUrl: e.target.value };
                                          next[mIdx] = { ...next[mIdx], lessons };
                                          setEditing({ ...editing, modules: next });
                                        }}
                                        placeholder="Lesson PDF / Worksheet URL (optional)"
                                        className="px-2.5 py-1.5 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-xs"
                                      />
                                    </div>

                                    <input
                                      value={lesson.summary || ''}
                                      onChange={(e) => {
                                        const next = [...editing.modules];
                                        const lessons = [...next[mIdx].lessons];
                                        lessons[lIdx] = { ...lessons[lIdx], summary: e.target.value };
                                        next[mIdx] = { ...next[mIdx], lessons };
                                        setEditing({ ...editing, modules: next });
                                      }}
                                      placeholder="Short lesson summary / notes (optional)"
                                      className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-xs"
                                    />
                                  </div>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </section>

                    {/* 5. Per-Product FAQ Builder (Strictly Isolated to This Product) */}
                    <section className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-5 sm:p-6 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--line)]">
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-xl bg-[var(--soft)] text-[var(--red)] grid place-items-center shrink-0">
                            <HelpCircle className="w-4 h-4" />
                          </div>
                          <div>
                            <h3 className="font-bold text-base text-[var(--ink)]">Product-Specific FAQ</h3>
                            <p className="text-xs text-[var(--mute)]">
                              Only the questions added here will appear on this product&apos;s page (no random global FAQs).
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          {site.faq.length > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                setEditing({
                                  ...editing,
                                  faq: [...editing.faq, ...site.faq.slice(0, 3).map((item) => ({ ...item }))],
                                })
                              }
                              className="px-3 py-2 rounded-xl border border-[var(--line)] bg-[var(--bg)] hover:border-[var(--red)] text-xs font-semibold cursor-pointer transition-colors"
                            >
                              + Import Defaults
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setEditing({ ...editing, faq: [...editing.faq, { q: '', a: '' }] })}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--red)] hover:bg-[var(--red-d)] text-white text-xs font-semibold cursor-pointer transition-colors"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Add FAQ</span>
                          </button>
                        </div>
                      </div>

                      {editing.faq.length === 0 ? (
                        <div className="p-6 text-center rounded-xl border border-dashed border-[var(--line)] bg-[var(--bg)] space-y-2.5">
                          <p className="text-xs text-[var(--mute)]">
                            এই প্রোডাক্টের জন্য এখনো কোনো FAQ যোগ করা হয়নি। FAQ না থাকলে প্রোডাক্ট পেজে কোনো FAQ সেকশন দেখাবে না।
                          </p>
                          <button
                            type="button"
                            onClick={() => setEditing({ ...editing, faq: [{ q: '', a: '' }] })}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--line)] bg-[var(--card)] hover:border-[var(--red)] text-xs font-semibold cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5 text-[var(--red)]" />
                            <span>Add First FAQ for This Product</span>
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {editing.faq.map((f, fIdx) => (
                            <div
                              key={fIdx}
                              className="p-4 rounded-xl bg-[var(--bg)] border border-[var(--line)] space-y-2.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-[var(--red)] tabular-nums">
                                  FAQ {String(fIdx + 1).padStart(2, '0')}
                                </span>
                                <div className="flex items-center gap-1">
                                  {fIdx > 0 && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const next = [...editing.faq];
                                        [next[fIdx - 1], next[fIdx]] = [next[fIdx], next[fIdx - 1]];
                                        setEditing({ ...editing, faq: next });
                                      }}
                                      aria-label="Move FAQ up"
                                      className="p-1.5 rounded-lg border border-[var(--line)] bg-[var(--card)] text-[var(--mute)] hover:text-[var(--ink)] cursor-pointer"
                                    >
                                      <ArrowUp className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                  {fIdx < editing.faq.length - 1 && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const next = [...editing.faq];
                                        [next[fIdx], next[fIdx + 1]] = [next[fIdx + 1], next[fIdx]];
                                        setEditing({ ...editing, faq: next });
                                      }}
                                      aria-label="Move FAQ down"
                                      className="p-1.5 rounded-lg border border-[var(--line)] bg-[var(--card)] text-[var(--mute)] hover:text-[var(--ink)] cursor-pointer"
                                    >
                                      <ArrowDown className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setEditing({ ...editing, faq: editing.faq.filter((_, i) => i !== fIdx) })
                                    }
                                    aria-label="Delete FAQ"
                                    className="p-1.5 rounded-lg text-[var(--red)] hover:bg-[var(--soft)] cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>

                              <input
                                value={f.q}
                                onChange={(e) => {
                                  const next = [...editing.faq];
                                  next[fIdx] = { ...next[fIdx], q: e.target.value };
                                  setEditing({ ...editing, faq: next });
                                }}
                                placeholder="Question (প্রশ্ন লিখুন)"
                                className="w-full px-3 py-2 rounded-lg border border-[var(--line)] bg-[var(--card)] text-xs sm:text-sm font-medium focus:outline-none focus:border-[var(--red)]"
                              />
                              <textarea
                                value={f.a}
                                onChange={(e) => {
                                  const next = [...editing.faq];
                                  next[fIdx] = { ...next[fIdx], a: e.target.value };
                                  setEditing({ ...editing, faq: next });
                                }}
                                placeholder="Answer (বিস্তারিত উত্তর লিখুন)"
                                className="w-full min-h-[64px] px-3 py-2 rounded-lg border border-[var(--line)] bg-[var(--card)] text-xs sm:text-sm focus:outline-none focus:border-[var(--red)]"
                              />
                            </div>
                          ))}
                        </div>
                      )}
                    </section>

                    {/* 6. Outcomes & Page Section Visibility */}
                    <section className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-5 sm:p-6 space-y-5">
                      <label className="block text-xs font-semibold space-y-1.5">
                        <span>Program Outcomes / যা পাবেন (one per line)</span>
                        <textarea
                          value={outText}
                          onChange={(e) => setOutText(e.target.value)}
                          placeholder="এক লাইনে একটি করে সুবিধা লিখুন..."
                          className="w-full min-h-[88px] px-3.5 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-sm font-normal focus:outline-none focus:border-[var(--red)]"
                        />
                      </label>

                      <div className="pt-3 border-t border-[var(--line)] space-y-2.5">
                        <span className="text-xs font-semibold text-[var(--ink)]">Product Page Sections</span>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                          {(
                            [
                              { key: 'cur', label: 'Curriculum' },
                              { key: 'faq', label: 'Product FAQ' },
                              { key: 'fb', label: 'Reviews' },
                              { key: 'rel', label: 'Related' },
                            ] as const
                          ).map((sec) => {
                            const checked = editing.sections?.[sec.key] !== false;
                            return (
                              <label
                                key={sec.key}
                                className="flex items-center gap-2 px-3 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-xs font-semibold cursor-pointer hover:border-[var(--red)]/50"
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={(e) =>
                                    setEditing({
                                      ...editing,
                                      sections: { ...editing.sections, [sec.key]: e.target.checked },
                                    })
                                  }
                                />
                                <span>{sec.label}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    </section>
                  </div>

                  {/* RIGHT STICKY SIDEBAR: THUMBNAIL STUDIO & LIVE PREVIEW */}
                  <aside className="space-y-5 xl:sticky xl:top-20">
                    {/* Thumbnail Manager Card */}
                    <section className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-5 space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <ImageIcon className="w-4 h-4 text-[var(--red)]" />
                          <h3 className="font-bold text-sm text-[var(--ink)]">Cover Thumbnail</h3>
                        </div>
                        <span className="text-[11px] text-[var(--mute)]">16:9 / 16:10</span>
                      </div>

                      {/* Interactive Dropzone + Live Artwork Preview */}
                      <label
                        onDragOver={(e) => {
                          e.preventDefault();
                          setThumbDragOver(true);
                        }}
                        onDragLeave={() => setThumbDragOver(false)}
                        onDrop={async (e) => {
                          e.preventDefault();
                          setThumbDragOver(false);
                          const file = e.dataTransfer.files?.[0];
                          if (file && file.type.startsWith('image/')) {
                            const dataUrl = await compressImageFile(file);
                            setThumbBroken(false);
                            setEditing({ ...editing, img: dataUrl });
                            showToast('থাম্বনেইল আপলোড হয়েছে');
                          }
                        }}
                        className={`group relative block aspect-[16/10] rounded-xl overflow-hidden border-2 cursor-pointer transition-all bg-neutral-900 ${
                          thumbDragOver
                            ? 'border-[var(--red)] ring-2 ring-[var(--red)]/30'
                            : 'border-[var(--line)] hover:border-[var(--red)]/70'
                        }`}
                      >
                        {!thumbBroken && editing.img ? (
                          <img
                            src={editing.img}
                            alt={editing.title || 'Cover thumbnail'}
                            referrerPolicy="no-referrer"
                            onError={() => setThumbBroken(true)}
                            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                          />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-[#ff3b00] to-[#111827] p-4 flex flex-col justify-end">
                            <span className="text-white text-sm font-bold line-clamp-2">
                              {editing.title || 'Upload or paste thumbnail'}
                            </span>
                          </div>
                        )}

                        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1.5 text-white text-xs font-semibold">
                          <Upload className="w-5 h-5" />
                          <span>Click or Drop Image</span>
                        </div>

                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              const dataUrl = await compressImageFile(file);
                              setThumbBroken(false);
                              setEditing({ ...editing, img: dataUrl });
                              showToast('থাম্বনেইল আপলোড হয়েছে');
                            }
                          }}
                        />
                      </label>

                      <label className="block text-xs font-semibold space-y-1.5">
                        <span>Or Paste Cover Image URL</span>
                        <input
                          value={editing.img?.startsWith('data:') ? '' : editing.img || ''}
                          onChange={(e) => {
                            setThumbBroken(false);
                            setEditing({ ...editing, img: e.target.value });
                          }}
                          placeholder="https://... or /src/assets/images/..."
                          className="w-full px-3 py-2 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-xs font-normal focus:outline-none focus:border-[var(--red)]"
                        />
                      </label>

                      <div className="space-y-1.5">
                        <span className="text-[11px] font-semibold text-[var(--mute)]">Quick Studio Covers</span>
                        <div className="grid grid-cols-6 gap-1.5">
                          {[
                            '/src/assets/images/course_ecommerce_1796298056107.jpg',
                            '/src/assets/images/course_marketing_1796298056942.jpg',
                            '/src/assets/images/course_masterclass_1796298056657.jpg',
                            '/src/assets/images/ebook_workbook_1796298056251.jpg',
                            '/src/assets/images/hero_academy_mentor_1796298056529.jpg',
                            '/src/assets/images/founder_portrait_1796298056548.jpg',
                          ].map((presetUrl, pIdx) => {
                            const isActive = editing.img === presetUrl;
                            return (
                              <button
                                key={pIdx}
                                type="button"
                                onClick={() => {
                                  setThumbBroken(false);
                                  setEditing({ ...editing, img: presetUrl });
                                }}
                                aria-label={`Select cover preset ${pIdx + 1}`}
                                className={`aspect-square rounded-lg overflow-hidden border-2 cursor-pointer transition-all ${
                                  isActive ? 'border-[var(--red)] scale-105' : 'border-transparent hover:border-[var(--line)]'
                                }`}
                              >
                                <img
                                  src={presetUrl}
                                  alt={`Preset ${pIdx + 1}`}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </section>

                    {/* Live Storefront Summary Card */}
                    <section className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-5 space-y-4">
                      <div className="text-xs font-bold uppercase tracking-wider text-[var(--mute)]">
                        Live Listing Summary
                      </div>

                      <div className="space-y-2 pb-3 border-b border-[var(--line)]">
                        <div className="text-xs font-bold text-[var(--red)] uppercase tracking-wider">
                          {editing.type}
                        </div>
                        <div className="font-bold text-base text-[var(--ink)] leading-snug line-clamp-2">
                          {editing.title || 'Untitled Product'}
                        </div>
                        <div className="flex items-baseline gap-2 tabular-nums">
                          <span className="font-display font-extrabold text-xl text-[var(--red)]">
                            {editing.price <= 0 ? 'Free' : formatPrice(editing.price)}
                          </span>
                          {editing.oldPrice && editing.oldPrice > editing.price && (
                            <s className="text-xs text-[var(--mute)]">{formatPrice(editing.oldPrice)}</s>
                          )}
                        </div>
                        <div className="text-xs text-[var(--mute)]">
                          {editing.modules.length} modules · {editing.faq.filter((f) => f.q.trim() && f.a.trim()).length}{' '}
                          FAQs
                        </div>
                      </div>

                      <label className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[var(--line)] bg-[var(--bg)] cursor-pointer">
                        <div>
                          <div className="text-xs font-bold text-[var(--ink)]">
                            {editing.published ? 'Published' : 'Draft Mode'}
                          </div>
                          <div className="text-[11px] text-[var(--mute)]">
                            {editing.published ? 'Visible to all visitors' : 'Hidden from storefront'}
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          checked={editing.published}
                          onChange={(e) => setEditing({ ...editing, published: e.target.checked })}
                          className="w-4 h-4 accent-[var(--red)]"
                        />
                      </label>

                      <div className="flex flex-col gap-2 pt-1">
                        <button
                          type="submit"
                          className="w-full py-3 rounded-xl bg-[var(--red)] hover:bg-[var(--red-d)] text-white text-sm font-bold cursor-pointer transition-colors shadow-[0_12px_24px_-12px_rgba(255,59,0,0.65)]"
                        >
                          Save Product
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditing(null)}
                          className="w-full py-2.5 rounded-xl border border-[var(--line)] hover:bg-[var(--bg)] text-xs font-semibold text-[var(--mute)] cursor-pointer transition-colors"
                        >
                          Cancel &amp; Go Back
                        </button>
                      </div>
                    </section>
                  </aside>
                </div>
              </form>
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
                      <option value="template">template</option>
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
                            <td className="py-3 px-3 uppercase text-xs font-bold text-[var(--red)]">{p.type}</td>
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
                                className="px-3 py-1.5 rounded-lg border border-[var(--line)] hover:border-[var(--red)] text-xs font-semibold cursor-pointer"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteProduct(p.id)}
                                className="px-3 py-1.5 rounded-lg border border-[var(--red)] text-[var(--red)] text-xs font-semibold cursor-pointer"
                              >
                                Delete
                              </button>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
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
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const dataUrl = await compressImageFile(file, 720);
                        if (dataUrl.length > 190000) {
                          showToast('ছবিটি একটু বড়, অনুগ্রহ করে ছোট সাইজের ছবি দিন অথবা লিংক ব্যবহার করুন।');
                          return;
                        }
                        setSiteDraft({ ...siteDraft, fimg: dataUrl });
                        showToast('মেন্টর ছবি আপলোড হয়েছে — Save Content বাটনে ক্লিক করে সংরক্ষণ করুন।');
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
                            const file = e.target.files?.[0];
                            if (!file) return;
                            const dataUrl = await compressImageFile(file, 720);
                            if (dataUrl.length > 190000) {
                              showToast('ছবিটি একটু বড়, অনুগ্রহ করে ছোট সাইজের ছবি দিন অথবা লিংক ব্যবহার করুন।');
                              return;
                            }
                            setSiteDraft({ ...siteDraft, fimg: dataUrl });
                            showToast('মেন্টর ছবি আপলোড হয়েছে — Save Content বাটনে ক্লিক করে সংরক্ষণ করুন।');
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
