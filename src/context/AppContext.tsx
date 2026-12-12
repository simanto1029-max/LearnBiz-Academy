import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  EmailAuthProvider,
  User,
  createUserWithEmailAndPassword,
  getRedirectResult,
  linkWithCredential,
  onAuthStateChanged,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updatePassword,
  updateProfile,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  Timestamp,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType, testConnection } from '../firebase';
import { syncFirestoreFileAccess, normalizeStoredVideoSource } from '../utils/media';
import { AdminTab, safeDecodeURIComponent, StudentWorkspaceTab } from '../utils/routing';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  DEFAULT_AI_CONFIG,
  DEFAULT_PRODUCTS,
  DEFAULT_REVIEWS,
  DEFAULT_SITE_CONFIG,
  LEGACY_FOUNDER_PORTRAIT_IMG,
} from '../data/defaults';
import {
  ActivityLog,
  AiChatLog,
  AiConfig,
  AiCorrection,
  Coupon,
  Enrollment,
  Expense,
  Order,
  OrderStatus,
  Product,
  Review,
  SiteConfig,
  UserProfile,
  UserRole,
} from '../types';

export type RouteView =
  | { name: 'home' }
  | { name: 'courses' }
  | { name: 'ebooks' }
  | { name: 'shop' }
  | { name: 'search'; q: string; cat: string }
  | { name: 'detail'; id: string }
  | { name: 'checkout'; id: string }
  | { name: 'thankyou'; orderId: string; itemId: string; amount: number; method: string; manual: boolean }
  | {
      name: 'dashboard';
      tab?: 'learning' | 'orders' | 'reviews' | 'profile';
      subTab?: StudentWorkspaceTab;
      playId?: string;
      lessonParam?: string;
    }
  | { name: 'admin'; subTab?: AdminTab; editTarget?: string }
  | { name: 'legal'; key: 'privacy' | 'terms' | 'refund' };

export interface NavigateOptions {
  replace?: boolean;
  scroll?: boolean;
}

interface AppContextValue {
  user: User | null;
  profile: UserProfile | null;
  role: UserRole | null;
  isAdmin: boolean;
  authReady: boolean;
  siteLoaded: boolean;
  backendReady: boolean;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  route: RouteView;
  navigate: (hash: string, options?: NavigateOptions) => void;
  site: SiteConfig;
  products: Product[];
  reviews: Review[];
  orders: Order[];
  enrollments: Enrollment[];
  coupons: Coupon[];
  students: UserProfile[];
  expenses: Expense[];
  logs: ActivityLog[];
  aiConfig: AiConfig;
  aiCorrections: AiCorrection[];
  aiChatLogs: AiChatLog[];
  toastMsg: string | null;
  showToast: (msg: string) => void;
  hasPasswordProvider: boolean;
  authError: string | null;
  clearAuthError: () => void;
  loginWithGoogle: () => Promise<User | null>;
  loginWithEmail: (params: { email: string; password: string }) => Promise<User | null>;
  registerWithEmail: (params: { name: string; email: string; password: string; phone?: string }) => Promise<User | null>;
  sendForgotPasswordEmail: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  updateUserProfile: (params: { displayName: string; photoURL: string }) => Promise<void>;
  changeUserPassword: (params: { currentPassword?: string; newPassword: string }) => Promise<void>;
  sendResetPasswordEmail: () => Promise<void>;
  formatPrice: (amount: number) => string;
  getEnrolledCount: (itemId: string, baseCount: number) => number;
  getUserEnrollment: (itemId: string) => Enrollment | undefined;
  getUserPendingOrder: (itemId: string) => Order | undefined;
  toggleLessonComplete: (enrollment: Enrollment, lessonId: string, totalLessons: number) => Promise<void>;
  markLessonCompleted: (enrollment: Enrollment, lessonId: string, totalLessons: number) => Promise<void>;
  submitReview: (itemId: string, rating: number, text: string) => Promise<void>;
  validateCoupon: (code: string, itemId: string) => Promise<{ valid: boolean; coupon?: Coupon; message: string }>;
  completeOnlineEnrollment: (params: {
    product: Product;
    amount: number;
    couponCode: string;
    method: string;
    tranId: string;
    paymentToken: string;
    phone?: string;
    authUser?: User;
    customerName?: string;
  }) => Promise<void>;
  submitManualEnrollment: (params: {
    product: Product;
    amount: number;
    couponCode: string;
    method: string;
    trxId: string;
    phone?: string;
    authUser?: User;
    customerName?: string;
  }) => Promise<string>;
  // Admin actions
  seedDefaultDatabase: () => Promise<void>;
  saveProduct: (product: Product) => Promise<void>;
  deleteProduct: (id: string) => Promise<void>;
  toggleProductPublish: (product: Product) => Promise<void>;
  updateOrderStatus: (order: Order, newStatus: OrderStatus) => Promise<void>;
  deleteOrder: (order: Order) => Promise<void>;
  createManualAdminEnrollment: (params: {
    product: Product;
    name: string;
    email: string;
    phone: string;
    method: string;
    note: string;
    couponCode: string;
    amount: number;
    status: 'paid' | 'pending';
  }) => Promise<void>;
  saveCoupon: (coupon: Omit<Coupon, 'used' | 'createdAt'>) => Promise<void>;
  deleteCoupon: (code: string) => Promise<void>;
  approveReview: (reviewId: string) => Promise<void>;
  deleteReview: (reviewId: string) => Promise<void>;
  saveSiteConfig: (next: SiteConfig) => Promise<void>;
  addExpense: (label: string, amt: number) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;
  toggleSuspendUser: (student: UserProfile) => Promise<void>;
  toggleAdminRole: (student: UserProfile) => Promise<void>;
  saveAiConfig: (next: AiConfig) => Promise<void>;
  saveAiCorrection: (correction: { id?: string; question: string; answer: string; active: boolean }) => Promise<void>;
  deleteAiCorrection: (id: string) => Promise<void>;
  recordAiChatLog: (params: { question: string; answer: string; recommendedIds: string[] }) => Promise<void>;
  markAiChatLogResolved: (id: string, resolved: boolean) => Promise<void>;
  deleteAiChatLog: (id: string) => Promise<void>;
  checkoutTarget: Product | null;
  setCheckoutTarget: (p: Product | null) => void;
  authPromptOpen: boolean;
  setAuthPromptOpen: (v: boolean) => void;
  fetchCourseVideoMap: (productId: string, forceRefresh?: boolean) => Promise<Record<string, string>>;
}

const AppContext = createContext<AppContextValue | null>(null);

function tsToMs(v: unknown): number {
  if (v instanceof Timestamp) return v.toMillis();
  if (typeof v === 'number') return v;
  return Date.now();
}

function isSafeAvatarUrl(val: string): boolean {
  if (!val) return true;
  if (val.length > 48000) return false;
  if (/^https?:\/\//i.test(val)) return val.length <= 2000;
  return /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(val);
}

function mapFirebaseAuthError(error: unknown, mode: 'google' | 'login' | 'register' | 'reset'): string {
  const code = (error as { code?: string })?.code || '';
  const host = typeof window !== 'undefined' ? window.location.hostname : '';

  if (code === 'auth/unauthorized-domain') {
    return `এই ডোমেইনটি (${host}) Firebase Authentication-এ অনুমোদিত নয়। Firebase Console → Authentication → Settings → Authorized domains-এ "${host}" যুক্ত করুন।`;
  }
  if (code === 'auth/operation-not-allowed') {
    return mode === 'google'
      ? 'Firebase Console-এ Google Sign-in চালু করা নেই।'
      : 'Firebase Console → Authentication → Sign-in method থেকে Email/Password চালু করুন।';
  }
  if (code === 'auth/popup-blocked') {
    return 'ব্রাউজারে পপআপ ব্লক করা আছে। রিডাইরেক্টের মাধ্যমে লগইন শুরু হচ্ছে...';
  }
  if (code === 'auth/network-request-failed') {
    return 'ইন্টারনেট সংযোগে সমস্যা হয়েছে। সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।';
  }
  if (code === 'auth/email-already-in-use') {
    return 'এই ইমেইল দিয়ে আমাদের ওয়েবসাইটে আগেই একটি অ্যাকাউন্ট তৈরি করা আছে। অনুগ্রহ করে নতুন করে রেজিস্ট্রেশন না করে আপনার পাসওয়ার্ড দিয়ে লগইন করুন অথবা Google ব্যবহার করুন।';
  }
  if (code === 'auth/invalid-email') {
    return 'সঠিক ইমেইল অ্যাড্রেস লিখুন।';
  }
  if (code === 'auth/weak-password') {
    return 'পাসওয়ার্ডটি খুব দুর্বল। কমপক্ষে ৮ অক্ষরের শক্তিশালী পাসওয়ার্ড দিন।';
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return mode === 'reset'
      ? 'এই ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি।'
      : 'ইমেইল বা পাসওয়ার্ড সঠিক নয়। (আপনি Google দিয়ে খুলে থাকলে Continue with Google ব্যবহার করুন।)';
  }
  if (code === 'auth/user-disabled') {
    return 'এই অ্যাকাউন্টটি সাময়িকভাবে বন্ধ করা হয়েছে। সাপোর্টে যোগাযোগ করুন।';
  }
  if (code === 'auth/too-many-requests') {
    return 'অনেকবার ভুল চেষ্টা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।';
  }
  if (error instanceof Error && error.message && !error.message.includes('Firebase:')) {
    return error.message;
  }
  return 'লগইন বা রেজিস্ট্রেশনে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।';
}

const HOME_SECTION_IDS = new Set(['programs', 'founder', 'contact', 'reviews', 'faq']);
const SITE_CACHE_KEY = 'lb_cache_site_v1';
const AI_CONFIG_CACHE_KEY = 'lb_cache_ai_v1';
const PRODUCTS_CACHE_KEY = 'lb_cache_products_v1';
const REVIEWS_CACHE_KEY = 'lb_cache_reviews_v1';
const AUTH_HINT_KEY = 'lb_had_auth';

function readCachedJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeCachedJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

function resolveSiteConfig(data: Partial<SiteConfig>): SiteConfig {
  const resolvedFimg =
    !data.fimg || data.fimg === LEGACY_FOUNDER_PORTRAIT_IMG
      ? DEFAULT_SITE_CONFIG.fimg
      : data.fimg;
  return {
    ...DEFAULT_SITE_CONFIG,
    ...data,
    logo: data.logo || DEFAULT_SITE_CONFIG.logo,
    fimg: resolvedFimg,
    ann: data.ann || DEFAULT_SITE_CONFIG.ann,
    faq: data.faq || DEFAULT_SITE_CONFIG.faq,
  };
}

function resolveAiConfig(data: Partial<AiConfig>): AiConfig {
  const prompts = Array.isArray(data.suggestedPrompts)
    ? data.suggestedPrompts.map((p) => String(p || '').trim()).filter(Boolean).slice(0, 6)
    : DEFAULT_AI_CONFIG.suggestedPrompts;
  return {
    enabled: data.enabled === undefined ? DEFAULT_AI_CONFIG.enabled : Boolean(data.enabled),
    botName: String(data.botName || DEFAULT_AI_CONFIG.botName).slice(0, 60),
    welcomeMsg: String(data.welcomeMsg || DEFAULT_AI_CONFIG.welcomeMsg).slice(0, 500),
    systemRules: String(data.systemRules ?? DEFAULT_AI_CONFIG.systemRules).slice(0, 4000),
    suggestedPrompts: prompts,
  };
}

function normalizeProduct(raw: Partial<Product> | null | undefined, idFallback?: string): Product | null {
  if (!raw || typeof raw !== 'object') return null;
  const id = String(raw.id || idFallback || '').trim();
  if (!id) return null;
  const type = raw.type === 'master' || raw.type === 'ebook' || raw.type === 'template' ? raw.type : 'course';
  const rawModules = Array.isArray(raw.modules) ? raw.modules : [];
  const modules = rawModules
    .filter((m): m is NonNullable<typeof m> => Boolean(m && typeof m === 'object'))
    .map((m) => ({
      title: String(m.title || ''),
      badge: m.badge ? String(m.badge) : '',
      lessons: Array.isArray(m.lessons)
        ? m.lessons.filter((l): l is NonNullable<typeof l> => Boolean(l && typeof l === 'object'))
        : [],
    }));
  return {
    ...(raw as Product),
    id,
    type,
    title: String(raw.title || ''),
    desc: String(raw.desc || ''),
    price: Number(raw.price || 0),
    oldPrice: raw.oldPrice ?? null,
    badges: String(raw.badges || ''),
    who: String(raw.who || ''),
    bio: String(raw.bio || ''),
    level: String(raw.level || ''),
    size: String(raw.size || ''),
    lang: String(raw.lang || ''),
    img: String(raw.img || ''),
    ebookDetails: typeof raw.ebookDetails === 'string' ? raw.ebookDetails : '',
    digitalItems: Array.isArray(raw.digitalItems) ? raw.digitalItems : [],
    outcomes: Array.isArray(raw.outcomes) ? raw.outcomes : [],
    modules,
    faq: Array.isArray(raw.faq) ? raw.faq : [],
    sections: raw.sections && typeof raw.sections === 'object' ? raw.sections : {},
    published: Boolean(raw.published),
    baseEnrolled: Number(raw.baseEnrolled || 0),
  };
}

function normalizeEnrollment(raw: Partial<Enrollment> | null | undefined, idFallback: string): Enrollment {
  const safe = raw && typeof raw === 'object' ? raw : {};
  const itemType =
    safe.itemType === 'master' || safe.itemType === 'ebook' || safe.itemType === 'template'
      ? safe.itemType
      : 'course';
  return {
    id: String(safe.id || idFallback),
    userId: String(safe.userId || ''),
    itemId: String(safe.itemId || ''),
    orderId: String(safe.orderId || ''),
    itemTitle: String(safe.itemTitle || ''),
    itemType,
    status: safe.status === 'revoked' ? 'revoked' : 'active',
    completedLessons: Array.isArray(safe.completedLessons)
      ? safe.completedLessons.map((x) => String(x))
      : [],
    progressPct: Number(safe.progressPct || 0),
    createdAtMs: tsToMs(safe.createdAt),
    createdAt: safe.createdAt,
    updatedAt: safe.updatedAt,
  };
}

function normalizeRouteInput(target: string): string {
  const trimmed = (target || '').trim();
  if (!trimmed || trimmed === '/' || trimmed === '#home' || trimmed === '/home') return '/';

  const withoutOrigin = trimmed.replace(/^https?:\/\/[^/]+/i, '');
  const raw = withoutOrigin.replace(/^#/, '').replace(/^\/+/, '');
  const [pathRaw, queryRaw] = raw.split('?');
  const pathPart = (pathRaw || '').replace(/\/+$/, '');
  const querySuffix = queryRaw ? `?${queryRaw}` : '';

  if (!pathPart || pathPart === 'home') return querySuffix ? `/${querySuffix}` : '/';
  if (pathPart.startsWith('c/')) return `/course/${pathPart.slice(2)}${querySuffix}`;
  if (pathPart.startsWith('course/')) return `/course/${pathPart.slice(7)}${querySuffix}`;
  if (pathPart.startsWith('courses/')) return `/course/${pathPart.slice(8)}${querySuffix}`;
  if (pathPart.startsWith('ebook/')) return `/ebook/${pathPart.slice(6)}${querySuffix}`;
  if (pathPart.startsWith('ebooks/')) return `/ebook/${pathPart.slice(7)}${querySuffix}`;
  if (pathPart.startsWith('shop/')) return `/shop/${pathPart.slice(5)}${querySuffix}`;
  if (pathPart.startsWith('product/')) return `/course/${pathPart.slice(8)}${querySuffix}`;
  if (pathPart.startsWith('checkout/')) return `/checkout/${pathPart.slice(9)}${querySuffix}`;
  if (pathPart === 'thank-you' || pathPart === 'thankyou') return `/thank-you${querySuffix}`;
  if (pathPart === 'privacy' || pathPart === 'privacy-policy') return '/privacy-policy';
  if (pathPart === 'terms' || pathPart === 'terms-of-service') return '/terms-of-service';
  if (pathPart === 'refund' || pathPart === 'refund-policy') return '/refund-policy';
  if (['courses', 'ebooks', 'shop', 'search', 'dashboard', 'admin', 'checkout'].includes(pathPart)) {
    return `/${pathPart}${querySuffix}`;
  }
  return `/${pathPart}${querySuffix}`;
}

function parseRoutePathAndSearch(pathPartInput: string, searchInput: string): RouteView {
  const pathPart = pathPartInput.replace(/^\/+|\/+$/g, '');
  const params = new URLSearchParams(searchInput.replace(/^\?/, ''));

  if (pathPart.startsWith('c/')) return { name: 'detail', id: safeDecodeURIComponent(pathPart.slice(2)) };
  if (pathPart.startsWith('course/')) return { name: 'detail', id: safeDecodeURIComponent(pathPart.slice(7)) };
  if (pathPart.startsWith('courses/')) return { name: 'detail', id: safeDecodeURIComponent(pathPart.slice(8)) };
  if (pathPart.startsWith('ebook/')) return { name: 'detail', id: safeDecodeURIComponent(pathPart.slice(6)) };
  if (pathPart.startsWith('ebooks/')) return { name: 'detail', id: safeDecodeURIComponent(pathPart.slice(7)) };
  if (pathPart.startsWith('shop/')) return { name: 'detail', id: safeDecodeURIComponent(pathPart.slice(5)) };
  if (pathPart.startsWith('product/')) return { name: 'detail', id: safeDecodeURIComponent(pathPart.slice(8)) };
  if (pathPart.startsWith('checkout/')) return { name: 'checkout', id: safeDecodeURIComponent(pathPart.slice(9)) };
  if (pathPart === 'thank-you' || pathPart === 'thankyou') {
    return {
      name: 'thankyou',
      orderId: params.get('orderId') || '',
      itemId: params.get('itemId') || '',
      amount: Number(params.get('amount') || 0),
      method: params.get('method') || '',
      manual: params.get('mode') === 'manual',
    };
  }

  if (pathPart === 'courses') return { name: 'courses' };
  if (pathPart === 'ebooks') return { name: 'ebooks' };
  if (pathPart === 'shop') return { name: 'shop' };
  if (pathPart === 'search') {
    return { name: 'search', q: params.get('q') || '', cat: params.get('c') || '' };
  }
  if (pathPart === 'dashboard' || pathPart.startsWith('dashboard/')) {
    const segs =
      pathPart === 'dashboard'
        ? []
        : pathPart
            .slice('dashboard/'.length)
            .split('/')
            .filter(Boolean);
    const seg1 = (segs[0] || '').toLowerCase();
    const seg2 = segs[1] ? safeDecodeURIComponent(segs[1]) : undefined;
    const seg3 = segs[2] ? safeDecodeURIComponent(segs[2]) : undefined;

    const queryTab = (params.get('tab') || '').toLowerCase();
    const legacyPlayId = params.get('play') ? safeDecodeURIComponent(params.get('play')!) : undefined;
    const queryLesson = params.get('lesson') ? safeDecodeURIComponent(params.get('lesson')!) : undefined;

    let subTab: StudentWorkspaceTab | undefined;
    let playId: string | undefined = seg2 || legacyPlayId;
    let lessonParam: string | undefined = seg3 || queryLesson;

    if (seg1 === 'courses' || seg1 === 'course') subTab = 'courses';
    else if (seg1 === 'ebooks' || seg1 === 'ebook') subTab = 'ebooks';
    else if (seg1 === 'shop') subTab = 'shop';
    else if (seg1 === 'certificates' || seg1 === 'certificate') subTab = 'certificates';
    else if (seg1 === 'orders' || seg1 === 'order') subTab = 'orders';
    else if (seg1 === 'reviews' || seg1 === 'review') subTab = 'reviews';
    else if (seg1 === 'help' || seg1 === 'support') subTab = 'support';
    else if (seg1 === 'profile' || seg1 === 'settings') subTab = 'profile';
    else if (seg1 === 'overview') subTab = 'overview';
    else if (queryTab === 'courses' || queryTab === 'learning') subTab = legacyPlayId ? 'courses' : 'courses';
    else if (queryTab === 'ebooks' || queryTab === 'ebook') subTab = 'ebooks';
    else if (queryTab === 'shop') subTab = 'shop';
    else if (queryTab === 'certificates') subTab = 'certificates';
    else if (queryTab === 'orders') subTab = 'orders';
    else if (queryTab === 'reviews') subTab = 'reviews';
    else if (queryTab === 'help' || queryTab === 'support') subTab = 'support';
    else if (queryTab === 'profile') subTab = 'profile';
    else if (!legacyPlayId) subTab = 'overview';

    const legacyTab: 'learning' | 'orders' | 'reviews' | 'profile' =
      subTab === 'orders' || subTab === 'reviews' || subTab === 'profile' ? subTab : 'learning';

    return { name: 'dashboard', tab: legacyTab, subTab, playId, lessonParam };
  }
  if (pathPart === 'admin' || pathPart.startsWith('admin/')) {
    const segs =
      pathPart === 'admin'
        ? []
        : pathPart
            .slice('admin/'.length)
            .split('/')
            .filter(Boolean);
    const seg1 = (segs[0] || '').toLowerCase();
    const seg2 = segs[1] ? safeDecodeURIComponent(segs[1]) : undefined;

    const map: Record<string, AdminTab> = {
      '': 'dash',
      dashboard: 'dash',
      products: 'items',
      product: 'items',
      items: 'items',
      orders: 'ord',
      order: 'ord',
      coupons: 'cp',
      coupon: 'cp',
      finance: 'fin',
      students: 'stu',
      users: 'stu',
      content: 'con',
      reviews: 'rev',
      announcements: 'ann',
      'ai-agent': 'ai',
      ai: 'ai',
      settings: 'set',
      'activity-log': 'log',
      logs: 'log',
      log: 'log',
    };
    const subTab: AdminTab = map[seg1] || 'dash';
    const editTarget = subTab === 'items' ? seg2 : undefined;
    return { name: 'admin', subTab, editTarget };
  }
  if (pathPart === 'privacy' || pathPart === 'privacy-policy') return { name: 'legal', key: 'privacy' };
  if (pathPart === 'terms' || pathPart === 'terms-of-service') return { name: 'legal', key: 'terms' };
  if (pathPart === 'refund' || pathPart === 'refund-policy') return { name: 'legal', key: 'refund' };
  return { name: 'home' };
}

function parseLocation(): RouteView {
  if (typeof window === 'undefined') return { name: 'home' };
  const rawHash = window.location.hash.replace(/^#/, '');
  if (rawHash && !HOME_SECTION_IDS.has(rawHash.split('?')[0])) {
    const [hashPath, hashQuery] = rawHash.split('?');
    return parseRoutePathAndSearch(hashPath || '', hashQuery || '');
  }
  return parseRoutePathAndSearch(window.location.pathname, window.location.search);
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [role, setRole] = useState<UserRole | null>(null);
  const [hasPasswordProvider, setHasPasswordProvider] = useState(false);
  const [authReady, setAuthReady] = useState(false);

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem('lb-theme');
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      // ignore
    }
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  const initialCachedSite = useMemo(() => readCachedJson<Partial<SiteConfig>>(SITE_CACHE_KEY), []);
  const initialCachedAi = useMemo(() => readCachedJson<Partial<AiConfig>>(AI_CONFIG_CACHE_KEY), []);
  const initialCachedProducts = useMemo(() => {
    const cached = readCachedJson<Product[]>(PRODUCTS_CACHE_KEY);
    if (!Array.isArray(cached) || cached.length === 0) return null;
    const normalized = cached
      .map((item) => normalizeProduct(item))
      .filter((p): p is Product => p !== null);
    return normalized.length > 0 ? normalized : null;
  }, []);
  const initialCachedReviews = useMemo(() => {
    const cached = readCachedJson<Review[]>(REVIEWS_CACHE_KEY);
    return Array.isArray(cached) && cached.length > 0 ? cached : null;
  }, []);

  const [route, setRoute] = useState<RouteView>(() => parseLocation());
  const [site, setSite] = useState<SiteConfig>(() =>
    initialCachedSite ? resolveSiteConfig(initialCachedSite) : DEFAULT_SITE_CONFIG
  );
  const [aiConfig, setAiConfig] = useState<AiConfig>(() =>
    initialCachedAi ? resolveAiConfig(initialCachedAi) : DEFAULT_AI_CONFIG
  );
  const [aiCorrections, setAiCorrections] = useState<AiCorrection[]>([]);
  const [aiChatLogs, setAiChatLogs] = useState<AiChatLog[]>([]);
  const [siteLoaded, setSiteLoaded] = useState<boolean>(() => Boolean(initialCachedSite));
  const [dbProducts, setDbProducts] = useState<Product[]>(() => initialCachedProducts || []);
  const [productsLoaded, setProductsLoaded] = useState<boolean>(() => Boolean(initialCachedProducts));
  const [dbReviews, setDbReviews] = useState<Review[]>(() => initialCachedReviews || []);
  const [reviewsLoaded, setReviewsLoaded] = useState<boolean>(() => Boolean(initialCachedReviews));
  const [orders, setOrders] = useState<Order[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [students, setStudents] = useState<UserProfile[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);
  const [checkoutTarget, setCheckoutTarget] = useState<Product | null>(null);
  const [authPromptOpen, setAuthPromptOpen] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const seededOnceRef = useRef(false);
  const pendingDisplayNameRef = useRef<string | null>(null);
  const pendingPhoneRef = useRef<string | null>(null);
  const courseVideoCacheRef = useRef<Map<string, Record<string, string>>>(new Map());

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastMsg(null), 3400);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem('lb-theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    if (site.color && /^#[0-9a-f]{6}$/i.test(site.color) && site.color.toLowerCase() !== '#c4111d') {
      document.documentElement.style.setProperty('--red', site.color);
    }
    if (site.seo) {
      document.title = site.seo;
    }
  }, [site.color, site.seo]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const navigate = useCallback((targetInput: string, options?: NavigateOptions) => {
    const trimmed = (targetInput || '').trim();
    if (!trimmed) return;

    // Handle external URLs safely
    if (/^https?:\/\//i.test(trimmed) && !trimmed.startsWith(window.location.origin)) {
      window.location.assign(trimmed);
      return;
    }

    const withoutOrigin = trimmed.replace(/^https?:\/\/[^/]+/i, '');
    const stripped = withoutOrigin.replace(/^\/?#/, '').replace(/^\/+/, '');
    const sectionKey = stripped.split('?')[0];

    if (HOME_SECTION_IDS.has(sectionKey)) {
      const isCurrentlyHome = window.location.pathname === '/' || window.location.pathname === '';
      if (!isCurrentlyHome) {
        window.history.pushState(null, '', '/');
        setRoute({ name: 'home' });
        setTimeout(() => {
          document.getElementById(sectionKey)?.scrollIntoView({ behavior: 'smooth' });
        }, 90);
      } else {
        document.getElementById(sectionKey)?.scrollIntoView({ behavior: 'smooth' });
      }
      return;
    }

    const cleanUrl = normalizeRouteInput(withoutOrigin);
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    if (safeDecodeURIComponent(currentUrl) !== safeDecodeURIComponent(cleanUrl) || window.location.hash) {
      if (options?.replace) {
        window.history.replaceState(null, '', cleanUrl);
      } else {
        window.history.pushState(null, '', cleanUrl);
      }
    }
    setRoute(parseLocation());
    if (options?.scroll !== false) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  useEffect(() => {
    // Upgrade legacy hash URLs (e.g. /#courses, /#c/1) to clean path URLs on first load
    const rawHash = window.location.hash.replace(/^#/, '');
    if (rawHash && !HOME_SECTION_IDS.has(rawHash.split('?')[0])) {
      const cleanUrl = normalizeRouteInput(rawHash);
      window.history.replaceState(null, '', cleanUrl);
      setRoute(parseLocation());
    }

    const onRouteChange = () => {
      setRoute(parseLocation());
    };
    window.addEventListener('popstate', onRouteChange);
    window.addEventListener('hashchange', onRouteChange);
    return () => {
      window.removeEventListener('popstate', onRouteChange);
      window.removeEventListener('hashchange', onRouteChange);
    };
  }, []);

  useEffect(() => {
    testConnection();
    getRedirectResult(auth)
      .then((res) => {
        if (res?.user) {
          setAuthPromptOpen(false);
          setAuthError(null);
          showToast(`স্বাগতম, ${res.user.displayName || 'শিক্ষার্থী'}!`);
        }
      })
      .catch((err) => {
        const msg = mapFirebaseAuthError(err, 'google');
        setAuthError(msg);
      });
  }, [showToast]);

  const isAdmin = role === 'admin';

  // Auth listener & user profile/role bootstrap
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setUser(fbUser);
      courseVideoCacheRef.current.clear();
      if (!fbUser) {
        try {
          localStorage.removeItem(AUTH_HINT_KEY);
        } catch {
          // ignore
        }
        setProfile(null);
        setRole(null);
        setHasPasswordProvider(false);
        setOrders([]);
        setEnrollments([]);
        setCoupons([]);
        setStudents([]);
        setExpenses([]);
        setLogs([]);
        setAiChatLogs([]);
        setAuthReady(true);
        return;
      }

      try {
        try {
          localStorage.setItem(AUTH_HINT_KEY, '1');
        } catch {
          // ignore
        }
        const isBootstrap =
          fbUser.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase() &&
          fbUser.emailVerified;

        const admRef = doc(db, 'admins', fbUser.uid);
        const userRef = doc(db, 'users', fbUser.uid);
        const privRef = doc(db, 'users', fbUser.uid, 'private', 'profile');

        const [admSnap, userSnap, privSnap] = await Promise.all([
          getDoc(admRef).catch(() => null),
          getDoc(userRef),
          getDoc(privRef),
        ]);

        const adminDocExists = Boolean(admSnap?.exists());
        const resolvedRole: UserRole = isBootstrap || adminDocExists ? 'admin' : 'student';
        setRole(resolvedRole);

        // Ensure admin doc exists for bootstrap admin
        if (isBootstrap && !adminDocExists) {
          setDoc(admRef, {
            uid: fbUser.uid,
            email: fbUser.email || BOOTSTRAP_ADMIN_EMAIL,
            name: fbUser.displayName || 'Admin',
            grantedBy: 'bootstrap',
            createdAt: serverTimestamp(),
          }).catch(() => {
            // ignore if already exists
          });
        }

        let suspended = false;
        let createdAtMs = Date.now();

        const initialPhoto =
          fbUser.photoURL && isSafeAvatarUrl(fbUser.photoURL) ? fbUser.photoURL.slice(0, 2000) : '';

        const pendingName = pendingDisplayNameRef.current;
        const resolvedName = (pendingName || fbUser.displayName || 'Student').slice(0, 120);

        if (!userSnap.exists()) {
          await setDoc(userRef, {
            uid: fbUser.uid,
            displayName: resolvedName,
            photoURL: initialPhoto,
            role: resolvedRole,
            suspended: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          const data = userSnap.data();
          suspended = Boolean(data.suspended);
          createdAtMs = tsToMs(data.createdAt);
        }

        const pendingPhone = pendingPhoneRef.current;
        let phone = '';
        if (!privSnap.exists()) {
          phone = (pendingPhone || '').slice(0, 40);
          await setDoc(privRef, {
            uid: fbUser.uid,
            email: fbUser.email || '',
            phone,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          phone = String(privSnap.data().phone || pendingPhone || '');
        }

        const savedData = userSnap.exists() ? userSnap.data() : null;
        const savedDisplayName =
          pendingName ||
          (typeof savedData?.displayName === 'string' && savedData.displayName.trim()
            ? savedData.displayName.trim()
            : fbUser.displayName || 'Student');
        pendingDisplayNameRef.current = null;
        pendingPhoneRef.current = null;
        const savedPhotoURL = typeof savedData?.photoURL === 'string' ? savedData.photoURL : initialPhoto;

        setHasPasswordProvider(fbUser.providerData.some((p) => p.providerId === 'password'));
        setProfile({
          uid: fbUser.uid,
          displayName: savedDisplayName,
          email: fbUser.email || '',
          phone,
          photoURL: savedPhotoURL,
          role: resolvedRole,
          suspended,
          createdAtMs,
        });
      } catch (error) {
        console.error('Auth profile sync error:', error);
      } finally {
        setAuthReady(true);
      }
    });
    return () => unsub();
  }, []);

  // Offline / slow-network safety unlock so initial render never stalls indefinitely
  useEffect(() => {
    if (siteLoaded && productsLoaded && reviewsLoaded) return;
    const timer = window.setTimeout(() => {
      setSiteLoaded(true);
      setProductsLoaded(true);
      setReviewsLoaded(true);
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [siteLoaded, productsLoaded, reviewsLoaded]);

  // Public site config & AI config listeners (start immediately on mount)
  useEffect(() => {
    const ref = doc(db, 'siteConfig', 'public');
    return onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          const resolved = resolveSiteConfig(snap.data() as Partial<SiteConfig>);
          setSite(resolved);
          writeCachedJson(SITE_CACHE_KEY, resolved);
        }
        setSiteLoaded(true);
      },
      (error) => {
        console.warn('SiteConfig read note:', error.message);
        setSiteLoaded(true);
      }
    );
  }, []);

  useEffect(() => {
    const ref = doc(db, 'aiConfig', 'public');
    return onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          const resolved = resolveAiConfig(snap.data() as Partial<AiConfig>);
          setAiConfig(resolved);
          writeCachedJson(AI_CONFIG_CACHE_KEY, resolved);
        }
      },
      (error) => {
        console.warn('AiConfig read note:', error.message);
      }
    );
  }, []);

  // Products listener (starts immediately on mount with public query; expands for admins)
  useEffect(() => {
    const q = isAdmin
      ? collection(db, 'products')
      : query(collection(db, 'products'), where('published', '==', true));
    return onSnapshot(
      q,
      (snap) => {
        const list: Product[] = snap.docs
          .map((d) => normalizeProduct(d.data() as Partial<Product>, d.id))
          .filter((p): p is Product => p !== null);
        setDbProducts(list);
        setProductsLoaded(true);
        writeCachedJson(
          PRODUCTS_CACHE_KEY,
          isAdmin ? list.filter((p) => p.published) : list
        );
      },
      (error) => {
        setProductsLoaded(true);
        handleFirestoreError(error, OperationType.LIST, 'products');
      }
    );
  }, [isAdmin]);

  // Reviews listener (starts immediately on mount with public query; expands for admins)
  useEffect(() => {
    const q = isAdmin
      ? collection(db, 'reviews')
      : query(collection(db, 'reviews'), where('status', '==', 'approved'));
    return onSnapshot(
      q,
      (snap) => {
        const list: Review[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            ...(data as Review),
            id: d.id,
            createdAtMs: tsToMs(data.createdAt),
          };
        });
        setDbReviews(list);
        setReviewsLoaded(true);
        writeCachedJson(
          REVIEWS_CACHE_KEY,
          isAdmin ? list.filter((r) => r.status === 'approved') : list
        );
      },
      (error) => {
        setReviewsLoaded(true);
        handleFirestoreError(error, OperationType.LIST, 'reviews');
      }
    );
  }, [isAdmin]);

  // Authenticated user's orders & enrollments (or all for Admin)
  useEffect(() => {
    if (!authReady || !user) return;

    const ordersQ = isAdmin
      ? collection(db, 'orders')
      : query(collection(db, 'orders'), where('userId', '==', user.uid));

    const unsubOrders = onSnapshot(
      ordersQ,
      (snap) => {
        const list: Order[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            ...(data as Order),
            id: d.id,
            createdAtMs: tsToMs(data.createdAt),
          };
        });
        list.sort((a, b) => b.createdAtMs - a.createdAtMs);
        setOrders(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'orders')
    );

    const enrollQ = isAdmin
      ? collection(db, 'enrollments')
      : query(collection(db, 'enrollments'), where('userId', '==', user.uid));

    const unsubEnroll = onSnapshot(
      enrollQ,
      (snap) => {
        const list: Enrollment[] = snap.docs.map((d) =>
          normalizeEnrollment(d.data() as Partial<Enrollment>, d.id)
        );
        setEnrollments(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'enrollments')
    );

    return () => {
      unsubOrders();
      unsubEnroll();
    };
  }, [authReady, user, isAdmin]);

  // Admin-only collections: coupons, users, expenses, activityLogs
  useEffect(() => {
    if (!authReady || !user || !isAdmin) return;

    const unsubCoupons = onSnapshot(
      collection(db, 'coupons'),
      (snap) => setCoupons(snap.docs.map((d) => ({ ...(d.data() as Coupon), code: d.id }))),
      (err) => handleFirestoreError(err, OperationType.LIST, 'coupons')
    );

    const unsubUsers = onSnapshot(
      collection(db, 'users'),
      async (snap) => {
        const rows = await Promise.all(
          snap.docs.map(async (d) => {
            const u = d.data();
            let email = '';
            let phone = '';
            try {
              const p = await getDoc(doc(db, 'users', d.id, 'private', 'profile'));
              if (p.exists()) {
                email = String(p.data().email || '');
                phone = String(p.data().phone || '');
              }
            } catch {
              // ignore
            }
            return {
              uid: d.id,
              displayName: String(u.displayName || 'Student'),
              email,
              phone,
              photoURL: String(u.photoURL || ''),
              role: (u.role as UserRole) || 'student',
              suspended: Boolean(u.suspended),
              createdAtMs: tsToMs(u.createdAt),
            } as UserProfile;
          })
        );
        setStudents(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'users')
    );

    const unsubExpenses = onSnapshot(
      collection(db, 'expenses'),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          label: String(d.data().label || ''),
          amt: Number(d.data().amt || 0),
          createdAtMs: tsToMs(d.data().createdAt),
        }));
        list.sort((a, b) => b.createdAtMs - a.createdAtMs);
        setExpenses(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'expenses')
    );

    const unsubLogs = onSnapshot(
      collection(db, 'activityLogs'),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          action: String(d.data().action || ''),
          actorUid: String(d.data().actorUid || ''),
          createdAtMs: tsToMs(d.data().createdAt),
        }));
        list.sort((a, b) => b.createdAtMs - a.createdAtMs);
        setLogs(list.slice(0, 100));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'activityLogs')
    );

    const unsubAiCorrections = onSnapshot(
      collection(db, 'aiCorrections'),
      (snap) => {
        const list: AiCorrection[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            question: String(data.question || ''),
            answer: String(data.answer || ''),
            active: Boolean(data.active),
            createdAtMs: tsToMs(data.createdAt),
          };
        });
        list.sort((a, b) => b.createdAtMs - a.createdAtMs);
        setAiCorrections(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'aiCorrections')
    );

    const unsubAiChatLogs = onSnapshot(
      collection(db, 'aiChatLogs'),
      (snap) => {
        const list: AiChatLog[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            userId: String(data.userId || ''),
            userName: String(data.userName || 'Student'),
            question: String(data.question || ''),
            answer: String(data.answer || ''),
            recommendedIds: Array.isArray(data.recommendedIds)
              ? data.recommendedIds.map((x) => String(x))
              : [],
            resolved: Boolean(data.resolved),
            createdAtMs: tsToMs(data.createdAt),
          };
        });
        list.sort((a, b) => b.createdAtMs - a.createdAtMs);
        setAiChatLogs(list.slice(0, 100));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'aiChatLogs')
    );

    return () => {
      unsubCoupons();
      unsubUsers();
      unsubExpenses();
      unsubLogs();
      unsubAiCorrections();
      unsubAiChatLogs();
    };
  }, [authReady, user, isAdmin]);

  const seedDefaultDatabase = useCallback(async () => {
    if (!user || !isAdmin) return;
    try {
      const batch = writeBatch(db);
      for (const p of DEFAULT_PRODUCTS) {
        batch.set(doc(db, 'products', p.id), {
          ...p,
          oldPrice: p.oldPrice ?? null,
          offerEnd: p.offerEnd ?? null,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const r of DEFAULT_REVIEWS) {
        batch.set(doc(db, 'reviews', r.id), {
          id: r.id,
          itemId: r.itemId,
          userId: r.userId,
          name: r.name,
          role: r.role || 'শিক্ষার্থী',
          rating: r.rating,
          text: r.text,
          status: r.status,
          verified: r.verified,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      batch.set(doc(db, 'siteConfig', 'public'), {
        ...DEFAULT_SITE_CONFIG,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'coupons', 'LEARNBIZ20'), {
        code: 'LEARNBIZ20',
        type: 'pct',
        val: 20,
        exp: '2027-12-31',
        lim: 0,
        itemId: '',
        used: 0,
        active: true,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      showToast('ডিফল্ট ক্যাটালগ ও সেটিংস ডাটাবেসে সেভ হয়েছে');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'products');
    }
  }, [user, isAdmin, showToast]);

  // Auto-seed once when admin logs into an empty database
  useEffect(() => {
    if (isAdmin && productsLoaded && dbProducts.length === 0 && !seededOnceRef.current) {
      seededOnceRef.current = true;
      seedDefaultDatabase();
    }
  }, [isAdmin, productsLoaded, dbProducts.length, seedDefaultDatabase]);

  const products = useMemo(() => {
    if (!productsLoaded) return [];
    if (dbProducts.length > 0) return dbProducts;
    return isAdmin ? [] : DEFAULT_PRODUCTS;
  }, [productsLoaded, dbProducts, isAdmin]);

  const reviews = useMemo(() => {
    if (!reviewsLoaded) return [];
    if (dbReviews.length > 0) return dbReviews;
    return DEFAULT_REVIEWS;
  }, [reviewsLoaded, dbReviews]);

  const backendReady = siteLoaded && productsLoaded;

  const logActivity = useCallback(
    async (action: string) => {
      if (!user || !isAdmin) return;
      const id = `log_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      try {
        await setDoc(doc(db, 'activityLogs', id), {
          id,
          action: action.slice(0, 400),
          actorUid: user.uid,
          createdAt: serverTimestamp(),
        });
      } catch {
        // non-blocking
      }
    },
    [user, isAdmin]
  );

  const loginWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      setAuthPromptOpen(false);
      showToast(`স্বাগতম, ${cred.user.displayName || 'শিক্ষার্থী'}!`);
      return cred.user;
    } catch (error: unknown) {
      const code = (error as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return null;
      }
      if (code === 'auth/popup-blocked') {
        try {
          await signInWithRedirect(auth, googleProvider);
          return null;
        } catch (redirErr) {
          const msg = mapFirebaseAuthError(redirErr, 'google');
          setAuthError(msg);
          showToast(msg);
          return null;
        }
      }
      console.error('Google Sign-In error:', error);
      const msg = mapFirebaseAuthError(error, 'google');
      setAuthError(msg);
      showToast(msg);
      return null;
    }
  }, [showToast]);

  const loginWithEmail = useCallback(
    async ({ email, password }: { email: string; password: string }) => {
      setAuthError(null);
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail || !password) {
        const msg = 'ইমেইল এবং পাসওয়ার্ড লিখুন।';
        setAuthError(msg);
        throw new Error(msg);
      }
      try {
        const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
        setAuthPromptOpen(false);
        showToast(`স্বাগতম, ${cred.user.displayName || 'শিক্ষার্থী'}!`);
        return cred.user;
      } catch (error: unknown) {
        console.error('Email Login error:', error);
        const msg = mapFirebaseAuthError(error, 'login');
        setAuthError(msg);
        throw new Error(msg);
      }
    },
    [showToast]
  );

  const registerWithEmail = useCallback(
    async ({ name, email, password, phone }: { name: string; email: string; password: string; phone?: string }) => {
      setAuthError(null);
      const cleanName = name.trim();
      const cleanEmail = email.trim().toLowerCase();
      const cleanPhone = (phone || '').trim().slice(0, 40);
      if (cleanName.length < 2 || cleanName.length > 120) {
        const msg = 'অনুগ্রহ করে আপনার পূর্ণ নাম লিখুন।';
        setAuthError(msg);
        throw new Error(msg);
      }
      if (!cleanEmail) {
        const msg = 'সঠিক ইমেইল অ্যাড্রেস লিখুন।';
        setAuthError(msg);
        throw new Error(msg);
      }
      if (password.length < 8 || password.length > 128) {
        const msg = 'পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।';
        setAuthError(msg);
        throw new Error(msg);
      }

      pendingDisplayNameRef.current = cleanName;
      pendingPhoneRef.current = cleanPhone || null;
      try {
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        try {
          await updateProfile(cred.user, { displayName: cleanName });
        } catch {
          // ignore
        }
        try {
          await updateDoc(doc(db, 'users', cred.user.uid), {
            displayName: cleanName,
            updatedAt: serverTimestamp(),
          });
        } catch {
          // doc may have just been created with pendingDisplayNameRef
        }
        if (cleanPhone) {
          try {
            await setDoc(
              doc(db, 'users', cred.user.uid, 'private', 'profile'),
              {
                uid: cred.user.uid,
                email: cleanEmail,
                phone: cleanPhone,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              },
              { merge: true }
            );
          } catch {
            // private profile may be written by auth listener
          }
        }
        try {
          await sendEmailVerification(cred.user);
        } catch {
          // optional verification email
        }
        setProfile((prev) =>
          prev ? { ...prev, displayName: cleanName, phone: cleanPhone || prev.phone } : prev
        );
        setAuthPromptOpen(false);
        showToast(`রেজিস্ট্রেশন সফল! স্বাগতম, ${cleanName}!`);
        return cred.user;
      } catch (error: unknown) {
        pendingDisplayNameRef.current = null;
        pendingPhoneRef.current = null;
        console.error('Email Register error:', error);
        const code = (error as { code?: string })?.code || '';
        const msg = mapFirebaseAuthError(error, 'register');
        setAuthError(msg);
        const wrapped = new Error(msg) as Error & { code?: string };
        wrapped.code = code;
        throw wrapped;
      }
    },
    [showToast]
  );

  const sendForgotPasswordEmail = useCallback(
    async (email: string) => {
      setAuthError(null);
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail) {
        const msg = 'পাসওয়ার্ড রিসেট করতে প্রথমে আপনার ইমেইল লিখুন।';
        setAuthError(msg);
        throw new Error(msg);
      }
      try {
        await sendPasswordResetEmail(auth, cleanEmail);
        showToast(`পাসওয়ার্ড রিসেট লিংক ${cleanEmail}-এ পাঠানো হয়েছে।`);
      } catch (error: unknown) {
        const msg = mapFirebaseAuthError(error, 'reset');
        setAuthError(msg);
        throw new Error(msg);
      }
    },
    [showToast]
  );

  const logout = useCallback(async () => {
    await signOut(auth);
    showToast('সফলভাবে লগআউট হয়েছে');
    navigate('/');
  }, [navigate, showToast]);

  const updateUserProfile = useCallback(
    async ({ displayName, photoURL }: { displayName: string; photoURL: string }) => {
      const current = auth.currentUser;
      if (!current) {
        setAuthPromptOpen(true);
        throw new Error('অনুগ্রহ করে প্রথমে লগইন করুন।');
      }
      const cleanName = displayName.trim();
      if (cleanName.length < 1 || cleanName.length > 120) {
        throw new Error('ডিসপ্লে নাম ১ থেকে ১২০ অক্ষরের মধ্যে হতে হবে।');
      }
      const cleanPhoto = photoURL.trim();
      if (!isSafeAvatarUrl(cleanPhoto)) {
        throw new Error('সঠিক HTTPS ইমেজ লিংক অথবা সংযুক্ত ছবি ব্যবহার করুন।');
      }

      await updateDoc(doc(db, 'users', current.uid), {
        displayName: cleanName,
        photoURL: cleanPhoto,
        updatedAt: serverTimestamp(),
      });

      try {
        const authPayload: { displayName: string; photoURL?: string } = { displayName: cleanName };
        if (cleanPhoto === '') {
          authPayload.photoURL = '';
        } else if (/^https?:\/\//i.test(cleanPhoto) && cleanPhoto.length <= 1800) {
          authPayload.photoURL = cleanPhoto;
        }
        await updateProfile(current, authPayload);
        await current.reload();
      } catch (authErr) {
        console.warn('Auth profile sync note:', authErr);
      }

      setProfile((prev) =>
        prev
          ? { ...prev, displayName: cleanName, photoURL: cleanPhoto }
          : {
              uid: current.uid,
              displayName: cleanName,
              email: current.email || '',
              phone: '',
              photoURL: cleanPhoto,
              role: role || 'student',
              suspended: false,
              createdAtMs: Date.now(),
            }
      );
      showToast('প্রোফাইল সফলভাবে আপডেট হয়েছে!');
    },
    [role, showToast]
  );

  const changeUserPassword = useCallback(
    async ({ currentPassword, newPassword }: { currentPassword?: string; newPassword: string }) => {
      const current = auth.currentUser;
      if (!current || !current.email) {
        setAuthPromptOpen(true);
        throw new Error('পাসওয়ার্ড পরিবর্তন করতে প্রথমে লগইন করুন।');
      }
      if (newPassword.length < 8 || newPassword.length > 128) {
        throw new Error('নতুন পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।');
      }

      const hasPwd = current.providerData.some((p) => p.providerId === 'password');

      try {
        if (hasPwd) {
          if (!currentPassword) {
            throw new Error('বর্তমান পাসওয়ার্ডটি লিখুন।');
          }
          if (currentPassword === newPassword) {
            throw new Error('নতুন পাসওয়ার্ডটি বর্তমান পাসওয়ার্ডের চেয়ে আলাদা হতে হবে।');
          }
          const cred = EmailAuthProvider.credential(current.email, currentPassword);
          await reauthenticateWithCredential(current, cred);
          await updatePassword(current, newPassword);
          showToast('পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে!');
        } else {
          const cred = EmailAuthProvider.credential(current.email, newPassword);
          try {
            await linkWithCredential(current, cred);
          } catch (err: unknown) {
            const code = (err as { code?: string })?.code || '';
            if (code === 'auth/requires-recent-login') {
              await reauthenticateWithPopup(current, googleProvider);
              await linkWithCredential(auth.currentUser || current, cred);
            } else {
              throw err;
            }
          }
          const refreshed = auth.currentUser || current;
          await refreshed.reload();
          setHasPasswordProvider(refreshed.providerData.some((p) => p.providerId === 'password'));
          showToast('অ্যাকাউন্টে পাসওয়ার্ড সফলভাবে সেট হয়েছে!');
        }
      } catch (err: unknown) {
        const code = (err as { code?: string })?.code || '';
        if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
          throw new Error('বর্তমান পাসওয়ার্ডটি সঠিক নয়।');
        }
        if (code === 'auth/weak-password') {
          throw new Error('পাসওয়ার্ডটি খুব দুর্বল। অন্তত ৮ অক্ষরের শক্তিশালী পাসওয়ার্ড দিন।');
        }
        if (code === 'auth/operation-not-allowed') {
          throw new Error(
            'Firebase Console-এ Email/Password Sign-in চালু নেই। অ্যাডমিনকে Firebase Authentication > Sign-in method থেকে Email/Password Enable করতে হবে।'
          );
        }
        if (code === 'auth/too-many-requests') {
          throw new Error('অনেকবার ভুল চেষ্টা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।');
        }
        if (code === 'auth/popup-closed-by-user') {
          throw new Error('নিরাপত্তা যাচাইয়ের পপআপ বন্ধ করা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।');
        }
        if (err instanceof Error) throw err;
        throw new Error('পাসওয়ার্ড আপডেট করা যায়নি।');
      }
    },
    [showToast]
  );

  const sendResetPasswordEmail = useCallback(async () => {
    const current = auth.currentUser;
    if (!current?.email) {
      throw new Error('ইউজার ইমেইল পাওয়া যায়নি।');
    }
    try {
      await sendPasswordResetEmail(auth, current.email);
      showToast(`পাসওয়ার্ড রিসেট লিংক ${current.email}-এ পাঠানো হয়েছে।`);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        throw new Error('Firebase Console-এ Email/Password Sign-in চালু করা নেই।');
      }
      throw new Error('পাসওয়ার্ড রিসেট ইমেইল পাঠানো যায়নি।');
    }
  }, [showToast]);

  const formatPrice = useCallback(
    (amount: number) => `${site.cur || '৳'}${Number(amount || 0).toLocaleString('en-US')}`,
    [site.cur]
  );

  const getEnrolledCount = useCallback(
    (itemId: string, baseCount: number) => {
      const live = enrollments.filter((e) => e.itemId === itemId && e.status === 'active').length;
      return (baseCount || 0) + live;
    },
    [enrollments]
  );

  const getUserEnrollment = useCallback(
    (itemId: string) => {
      if (!user) return undefined;
      return enrollments.find((e) => e.userId === user.uid && e.itemId === itemId && e.status === 'active');
    },
    [user, enrollments]
  );

  const getUserPendingOrder = useCallback(
    (itemId: string) => {
      if (!user) return undefined;
      return orders.find((o) => o.userId === user.uid && o.itemId === itemId && o.status === 'pending');
    },
    [user, orders]
  );

  const toggleLessonComplete = useCallback(
    async (enrollment: Enrollment, lessonId: string, totalLessons: number) => {
      const exists = enrollment.completedLessons.includes(lessonId);
      const nextLessons = exists
        ? enrollment.completedLessons.filter((id) => id !== lessonId)
        : [...enrollment.completedLessons, lessonId];
      const progressPct = totalLessons > 0 ? Math.min(100, Math.round((nextLessons.length / totalLessons) * 100)) : 100;

      try {
        await updateDoc(doc(db, 'enrollments', enrollment.id), {
          completedLessons: nextLessons,
          progressPct,
          updatedAt: serverTimestamp(),
        });
        showToast(exists ? 'লেসন অসম্পূর্ণ হিসেবে চিহ্নিত হয়েছে' : 'লেসন সম্পন্ন হয়েছে!');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `enrollments/${enrollment.id}`);
      }
    },
    [showToast]
  );

  const markLessonCompleted = useCallback(
    async (enrollment: Enrollment, lessonId: string, totalLessons: number) => {
      if (enrollment.completedLessons.includes(lessonId)) return;
      const nextLessons = [...enrollment.completedLessons, lessonId];
      const progressPct = totalLessons > 0 ? Math.min(100, Math.round((nextLessons.length / totalLessons) * 100)) : 100;

      try {
        await updateDoc(doc(db, 'enrollments', enrollment.id), {
          completedLessons: nextLessons,
          progressPct,
          updatedAt: serverTimestamp(),
        });
        showToast('ভিডিও দেখা শেষ হয়েছে! লেসন সম্পন্ন হিসেবে চিহ্নিত হয়েছে।');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `enrollments/${enrollment.id}`);
      }
    },
    [showToast]
  );

  const submitReview = useCallback(
    async (itemId: string, rating: number, text: string) => {
      if (!user) {
        setAuthPromptOpen(true);
        return;
      }
      const reviewId = `rev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const isVerifiedBuyer = enrollments.some((e) => e.userId === user.uid && e.itemId === itemId && e.status === 'active');
      try {
        await setDoc(doc(db, 'reviews', reviewId), {
          id: reviewId,
          itemId,
          userId: user.uid,
          name: (profile?.displayName || user.displayName || 'শিক্ষার্থী').slice(0, 120),
          role: 'শিক্ষার্থী',
          rating: Math.min(5, Math.max(1, Math.round(rating))),
          text: text.trim().slice(0, 600),
          status: 'pending',
          verified: isVerifiedBuyer,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showToast('ধন্যবাদ! অ্যাডমিন অনুমোদনের পর আপনার রিভিউ প্রকাশিত হবে।');
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `reviews/${reviewId}`);
      }
    },
    [user, profile, enrollments, showToast]
  );

  const validateCoupon = useCallback(
    async (code: string, itemId: string): Promise<{ valid: boolean; coupon?: Coupon; message: string }> => {
      const clean = code.trim().toUpperCase();
      if (!clean) return { valid: false, message: 'কুপন কোড লিখুন।' };
      try {
        const snap = await getDoc(doc(db, 'coupons', clean));
        if (!snap.exists()) {
          // Built-in fallback check if DB not yet seeded
          if (clean === 'LEARNBIZ20') {
            return {
              valid: true,
              coupon: { code: 'LEARNBIZ20', type: 'pct', val: 20, exp: '2027-12-31', lim: 0, itemId: '', used: 0, active: true },
              message: '২০% ছাড় প্রয়োগ হয়েছে!',
            };
          }
          return { valid: false, message: 'কুপন কোডটি সঠিক নয়।' };
        }
        const c = { ...(snap.data() as Coupon), code: snap.id };
        const today = new Date().toISOString().slice(0, 10);
        if (!c.active) return { valid: false, message: 'এই কুপনটি বর্তমানে নিষ্ক্রিয়।' };
        if (c.exp && c.exp < today) return { valid: false, message: 'কুপনের মেয়াদ শেষ হয়ে গেছে।' };
        if (c.lim > 0 && c.used >= c.lim) return { valid: false, message: 'কুপনের ব্যবহারের সীমা শেষ।' };
        if (c.itemId && c.itemId !== itemId) return { valid: false, message: 'এই কুপনটি এই প্রোডাক্টের জন্য প্রযোজ্য নয়।' };
        return {
          valid: true,
          coupon: c,
          message: c.type === 'pct' ? `${c.val}% ছাড় প্রয়োগ হয়েছে!` : `${formatPrice(c.val)} ছাড় প্রয়োগ হয়েছে!`,
        };
      } catch {
        return { valid: false, message: 'কুপন যাচাই করা যায়নি।' };
      }
    },
    [formatPrice]
  );

  // Ensure product exists in Firestore before atomic order/enrollment
  const ensureProductExistsInFirestore = useCallback(async (product: Product): Promise<boolean> => {
    if (dbProducts.some((p) => p.id === product.id)) return true;
    if (!isAdmin) {
      showToast('প্রোডাক্ট ক্যাটালগ এখনো ডাটাবেসে সিঙ্ক হয়নি। অ্যাডমিন লগইন করলে স্বয়ংক্রিয়ভাবে চালু হবে।');
      return false;
    }
    const pRef = doc(db, 'products', product.id);
    const snap = await getDoc(pRef);
    if (!snap.exists()) {
      await setDoc(pRef, {
        ...product,
        oldPrice: product.oldPrice ?? null,
        offerEnd: product.offerEnd ?? null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return true;
  }, [dbProducts, isAdmin, showToast]);

  const completeOnlineEnrollment = useCallback(
    async (params: {
      product: Product;
      amount: number;
      couponCode: string;
      method: string;
      tranId: string;
      paymentToken: string;
      phone?: string;
      authUser?: User;
      customerName?: string;
    }) => {
      const activeUser = params.authUser || auth.currentUser || user;
      if (!activeUser) throw new Error('Login required');
      const ready = await ensureProductExistsInFirestore(params.product);
      if (!ready) throw new Error('Catalog not synced');

      const orderId = params.tranId;
      const enrollmentId = `${activeUser.uid}_${params.product.id}`;
      const batch = writeBatch(db);
      const resolvedName = (
        params.customerName ||
        profile?.displayName ||
        activeUser.displayName ||
        'Student'
      ).slice(0, 120);
      const resolvedPhone = (params.phone || profile?.phone || '').slice(0, 40);

      batch.set(doc(db, 'orders', orderId), {
        id: orderId,
        userId: activeUser.uid,
        userName: resolvedName,
        userEmail: (activeUser.email || '').toLowerCase(),
        userPhone: resolvedPhone,
        itemId: params.product.id,
        itemTitle: params.product.title.slice(0, 200),
        amount: Math.max(0, Math.round(params.amount)),
        couponCode: params.couponCode || '',
        method: params.method,
        trxId: params.tranId,
        gatewayType: 'online',
        paymentToken: params.paymentToken,
        status: 'paid',
        note: `Verified Gateway Payment (${params.method})`,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'enrollments', enrollmentId), {
        id: enrollmentId,
        userId: activeUser.uid,
        itemId: params.product.id,
        orderId,
        itemTitle: params.product.title.slice(0, 200),
        itemType: params.product.type,
        status: 'active',
        completedLessons: [],
        progressPct: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      try {
        await batch.commit();
        if (resolvedPhone && !profile?.phone) {
          try {
            await setDoc(
              doc(db, 'users', activeUser.uid, 'private', 'profile'),
              {
                uid: activeUser.uid,
                email: (activeUser.email || '').toLowerCase(),
                phone: resolvedPhone,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              },
              { merge: true }
            );
          } catch {
            // optional phone backfill
          }
        }
        if (params.couponCode) {
          try {
            const cSnap = await getDoc(doc(db, 'coupons', params.couponCode));
            if (cSnap.exists()) {
              await updateDoc(doc(db, 'coupons', params.couponCode), {
                used: Number(cSnap.data().used || 0) + 1,
              });
            }
          } catch {
            // ignore coupon increment if fallback coupon
          }
        }
        showToast('পেমেন্ট সফল! কোর্স আপনার ড্যাশবোর্ডে আনলক হয়েছে।');
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `orders/${orderId}`);
      }
    },
    [user, profile, ensureProductExistsInFirestore, showToast]
  );

  // Handle SSLCommerz redirect return (/dashboard?payment=success&tranId=...&itemId=...&token=...)
  const handledRedirectTranRef = useRef<string | null>(null);
  useEffect(() => {
    if (!authReady) return;
    const rawHash = window.location.hash.replace(/^#/, '');
    const [, hashQueryPart] = rawHash.split('?');
    const queryStr = window.location.search.replace(/^\?/, '') || hashQueryPart || '';
    if (!queryStr) return;
    const params = new URLSearchParams(queryStr);
    const paymentStatus = params.get('payment');
    if (!paymentStatus) return;

    if (paymentStatus === 'fail' || paymentStatus === 'cancel') {
      showToast(paymentStatus === 'cancel' ? 'পেমেন্ট বাতিল করা হয়েছে।' : 'পেমেন্ট সম্পন্ন হয়নি। অনুগ্রহ করে আবার চেষ্টা করুন।');
      navigate('/dashboard/orders', { replace: true });
      return;
    }

    if (paymentStatus === 'success' && user) {
      const tranId = params.get('tranId') || '';
      const itemId = params.get('itemId') || '';
      const token = params.get('token') || '';
      if (!tranId || !itemId || !token || handledRedirectTranRef.current === tranId) return;
      const targetProd = products.find((p) => p.id === itemId);
      if (!targetProd) return;

      handledRedirectTranRef.current = tranId;
      (async () => {
        try {
          const resp = await fetch('/api/payments/verify-token', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ tranId, token }),
          });
          const data = await resp.json();
          if (resp.ok && data.verified) {
            await completeOnlineEnrollment({
              product: targetProd,
              amount: targetProd.price,
              couponCode: '',
              method: 'SSLCommerz',
              tranId,
              paymentToken: token,
            });
            navigate(
              `/thank-you?orderId=${encodeURIComponent(tranId)}&itemId=${encodeURIComponent(itemId)}&amount=${encodeURIComponent(String(targetProd.price))}&method=SSLCommerz&mode=online`
            );
          } else {
            showToast('পেমেন্ট টোকেন যাচাই করা যায়নি।');
          }
        } catch {
          showToast('পেমেন্ট যাচাই করতে সমস্যা হয়েছে।');
        }
      })();
    }
  }, [authReady, user, products, route, completeOnlineEnrollment, navigate, showToast]);

  const submitManualEnrollment = useCallback(
    async (params: {
      product: Product;
      amount: number;
      couponCode: string;
      method: string;
      trxId: string;
      phone?: string;
      authUser?: User;
      customerName?: string;
    }) => {
      const activeUser = params.authUser || auth.currentUser || user;
      if (!activeUser) throw new Error('Login required');
      const ready = await ensureProductExistsInFirestore(params.product);
      if (!ready) throw new Error('Catalog not synced');
      const orderId = `LB${Date.now().toString(36).toUpperCase()}`;
      const resolvedName = (
        params.customerName ||
        profile?.displayName ||
        activeUser.displayName ||
        'Student'
      ).slice(0, 120);
      const resolvedPhone = (params.phone || profile?.phone || '').slice(0, 40);
      try {
        await setDoc(doc(db, 'orders', orderId), {
          id: orderId,
          userId: activeUser.uid,
          userName: resolvedName,
          userEmail: (activeUser.email || '').toLowerCase(),
          userPhone: resolvedPhone,
          itemId: params.product.id,
          itemTitle: params.product.title.slice(0, 200),
          amount: Math.max(0, Math.round(params.amount)),
          couponCode: params.couponCode || '',
          method: params.method,
          trxId: params.trxId.trim(),
          gatewayType: 'manual',
          paymentToken: '',
          status: 'pending',
          note: `TrxID: ${params.trxId.trim()}`,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        if (resolvedPhone && !profile?.phone) {
          try {
            await setDoc(
              doc(db, 'users', activeUser.uid, 'private', 'profile'),
              {
                uid: activeUser.uid,
                email: (activeUser.email || '').toLowerCase(),
                phone: resolvedPhone,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              },
              { merge: true }
            );
          } catch {
            // optional phone backfill
          }
        }
        showToast('এনরোলমেন্ট অনুরোধ পাঠানো হয়েছে! অ্যাডমিন যাচাই করলে অ্যাক্সেস চালু হবে।');
        return orderId;
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `orders/${orderId}`);
      }
    },
    [user, profile, ensureProductExistsInFirestore, showToast]
  );

  const fetchCourseVideoMap = useCallback(
    async (productId: string, forceRefresh = false): Promise<Record<string, string>> => {
      const cleanId = (productId || '').trim();
      if (!cleanId) return {};
      if (!forceRefresh && courseVideoCacheRef.current.has(cleanId)) {
        return courseVideoCacheRef.current.get(cleanId) || {};
      }
      try {
        const snap = await getDoc(doc(db, 'courseVideos', cleanId));
        if (snap.exists()) {
          const data = snap.data() as { lessons?: Record<string, string> };
          const lessonsMap =
            data.lessons && typeof data.lessons === 'object' ? { ...data.lessons } : {};
          courseVideoCacheRef.current.set(cleanId, lessonsMap);
          return lessonsMap;
        }
      } catch {
        // Permission denied when student is not signed in or has no active enrollment
      }
      return {};
    },
    []
  );

  // Admin methods
  const saveProduct = useCallback(
    async (product: Product) => {
      if (!isAdmin || !user) return;
      try {
        const isVideoProduct = product.type === 'course' || product.type === 'master';
        const isFreeProduct = Number(product.price || 0) <= 0;
        const videoLessonsMap: Record<string, string> = {};

        const sanitizedModules = isVideoProduct
          ? (product.modules || []).slice(0, 40).map((mod) => ({
              ...mod,
              lessons: mod.lessons.map((lesson) => {
                const normalizedUrl = normalizeStoredVideoSource(lesson.videoUrl);
                if (normalizedUrl) {
                  videoLessonsMap[lesson.id] = normalizedUrl;
                }
                const hasVideo = Boolean(normalizedUrl || lesson.hasVideo);
                // Strip paid locked lesson links from public /products catalog; keep preview/free playable
                const keepPublicPreviewUrl = Boolean(lesson.preview || isFreeProduct);
                return {
                  ...lesson,
                  hasVideo,
                  videoUrl: keepPublicPreviewUrl ? normalizedUrl : '',
                };
              }),
            }))
          : [];

        const sanitizedDigitalItems = (product.digitalItems || [])
          .filter((item) => item.title && item.title.trim())
          .slice(0, 50)
          .map((item, idx) => ({
            id: (item.id || `item_${idx + 1}`).trim().slice(0, 128),
            title: item.title.trim().slice(0, 200),
            description: (item.description || '').trim().slice(0, 1500),
            meta: (item.meta || '').trim().slice(0, 60),
          }));

        const canDownload = isVideoProduct ? false : product.allowDownload !== false;
        const allowOnlineRead = isVideoProduct
          ? false
          : canDownload
            ? product.allowOnlineRead === true
            : true;

        const publicProductPayload: Product = {
          ...product,
          title: (product.title || '').trim().slice(0, 200),
          desc: (product.desc || '').slice(0, 5000),
          allowDownload: canDownload,
          allowOnlineRead,
          ebookDetails: (product.ebookDetails || '').trim().slice(0, 10000),
          digitalItems: sanitizedDigitalItems,
          modules: sanitizedModules,
          outcomes: (product.outcomes || []).slice(0, 25),
          faq: (product.faq || []).slice(0, 25),
          oldPrice: product.oldPrice ?? null,
          offerEnd: product.offerEnd ?? null,
        };

        const ref = doc(db, 'products', product.id);
        const snap = await getDoc(ref);
        await setDoc(ref, {
          ...publicProductPayload,
          createdAt: snap.exists() ? snap.data().createdAt : serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        const vaultRef = doc(db, 'courseVideos', product.id);
        const vaultSnap = await getDoc(vaultRef);
        await setDoc(vaultRef, {
          productId: product.id,
          isFree: isFreeProduct,
          lessons: videoLessonsMap,
          updatedBy: user.uid,
          createdAt: vaultSnap.exists() ? vaultSnap.data().createdAt : serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        courseVideoCacheRef.current.set(product.id, videoLessonsMap);

        await syncFirestoreFileAccess(product.fileUrl, product.id, isFreeProduct);
        await logActivity(`${snap.exists() ? 'Updated' : 'Created'} product: ${product.title}`);
        showToast('প্রোডাক্ট সেভ হয়েছে');
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `products/${product.id}`);
      }
    },
    [isAdmin, user, logActivity, showToast]
  );

  const deleteProduct = useCallback(
    async (id: string) => {
      if (!isAdmin) return;
      try {
        await deleteDoc(doc(db, 'products', id));
        await deleteDoc(doc(db, 'courseVideos', id)).catch(() => {});
        courseVideoCacheRef.current.delete(id);
        await logActivity(`Deleted product #${id}`);
        showToast('প্রোডাক্ট মুছে ফেলা হয়েছে');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `products/${id}`);
      }
    },
    [isAdmin, logActivity, showToast]
  );

  const toggleProductPublish = useCallback(
    async (product: Product) => {
      if (!isAdmin) return;
      try {
        await updateDoc(doc(db, 'products', product.id), {
          published: !product.published,
          updatedAt: serverTimestamp(),
        });
        await logActivity(`${!product.published ? 'Published' : 'Unpublished'}: ${product.title}`);
        showToast(!product.published ? 'প্রকাশিত হয়েছে' : 'ড্রাফট করা হয়েছে');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `products/${product.id}`);
      }
    },
    [isAdmin, logActivity, showToast]
  );

  const updateOrderStatus = useCallback(
    async (order: Order, newStatus: OrderStatus) => {
      if (!isAdmin) return;
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'orders', order.id), {
          status: newStatus,
          updatedAt: serverTimestamp(),
        });

        const enrollmentId = `${order.userId}_${order.itemId}`;
        const prod = products.find((p) => p.id === order.itemId);

        if (newStatus === 'paid') {
          const enrSnap = await getDoc(doc(db, 'enrollments', enrollmentId));
          if (enrSnap.exists()) {
            batch.update(doc(db, 'enrollments', enrollmentId), {
              status: 'active',
              updatedAt: serverTimestamp(),
            });
          } else {
            batch.set(doc(db, 'enrollments', enrollmentId), {
              id: enrollmentId,
              userId: order.userId,
              itemId: order.itemId,
              orderId: order.id,
              itemTitle: order.itemTitle,
              itemType: prod?.type || 'course',
              status: 'active',
              completedLessons: [],
              progressPct: 0,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } else if (newStatus === 'refunded' || newStatus === 'failed') {
          const enrSnap = await getDoc(doc(db, 'enrollments', enrollmentId));
          if (enrSnap.exists()) {
            batch.update(doc(db, 'enrollments', enrollmentId), {
              status: 'revoked',
              updatedAt: serverTimestamp(),
            });
          }
        }

        await batch.commit();
        await logActivity(`Order ${order.id} updated: ${order.status} -> ${newStatus}`);
        showToast(`অর্ডার স্ট্যাটাস "${newStatus}" এ আপডেট হয়েছে`);
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `orders/${order.id}`);
      }
    },
    [isAdmin, products, logActivity, showToast]
  );

  const deleteOrder = useCallback(
    async (order: Order) => {
      if (!isAdmin) return;
      try {
        const batch = writeBatch(db);
        batch.delete(doc(db, 'orders', order.id));
        const enrollmentId = `${order.userId}_${order.itemId}`;
        try {
          const enrSnap = await getDoc(doc(db, 'enrollments', enrollmentId));
          if (enrSnap.exists() && enrSnap.data().orderId === order.id) {
            batch.delete(doc(db, 'enrollments', enrollmentId));
          }
        } catch {
          // proceed with order deletion
        }
        await batch.commit();
        await logActivity(`Deleted order ${order.id} (${order.userEmail || order.userName})`);
        showToast('অর্ডারটি ডিলিট করা হয়েছে');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `orders/${order.id}`);
      }
    },
    [isAdmin, logActivity, showToast]
  );

  const createManualAdminEnrollment = useCallback(
    async (params: {
      product: Product;
      name: string;
      email: string;
      phone: string;
      method: string;
      note: string;
      couponCode: string;
      amount: number;
      status: 'paid' | 'pending';
    }) => {
      if (!isAdmin || !user) return;
      const cleanEmail = params.email.trim().toLowerCase();
      const matchedUser = students.find((s) => s.email.toLowerCase() === cleanEmail);
      const targetUid = matchedUser ? matchedUser.uid : `manual_${cleanEmail.replace(/[^a-zA-Z0-9]/g, '_').slice(0, 60)}`;
      const orderId = `LB${Date.now().toString(36).toUpperCase()}`;
      const enrollmentId = `${targetUid}_${params.product.id}`;

      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'orders', orderId), {
          id: orderId,
          userId: targetUid,
          userName: params.name.trim(),
          userEmail: cleanEmail,
          userPhone: params.phone.trim(),
          itemId: params.product.id,
          itemTitle: params.product.title,
          amount: Math.max(0, Math.round(params.amount)),
          couponCode: params.couponCode,
          method: params.method,
          trxId: params.note || orderId,
          gatewayType: 'admin',
          paymentToken: '',
          status: params.status,
          note: params.note || 'Admin manual enrollment',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        if (params.status === 'paid') {
          batch.set(doc(db, 'enrollments', enrollmentId), {
            id: enrollmentId,
            userId: targetUid,
            itemId: params.product.id,
            orderId,
            itemTitle: params.product.title,
            itemType: params.product.type,
            status: 'active',
            completedLessons: [],
            progressPct: 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        await batch.commit();
        await logActivity(`Manual admin enrollment: ${cleanEmail} -> ${params.product.title}`);
        showToast('ম্যানুয়াল এনরোলমেন্ট যোগ হয়েছে');
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `orders/${orderId}`);
      }
    },
    [isAdmin, user, students, logActivity, showToast]
  );

  const saveCoupon = useCallback(
    async (coupon: Omit<Coupon, 'used' | 'createdAt'>) => {
      if (!isAdmin) return;
      const code = coupon.code.trim().toUpperCase();
      try {
        await setDoc(doc(db, 'coupons', code), {
          ...coupon,
          code,
          used: 0,
          createdAt: serverTimestamp(),
        });
        await logActivity(`Created coupon: ${code}`);
        showToast(`কুপন "${code}" তৈরি হয়েছে`);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `coupons/${code}`);
      }
    },
    [isAdmin, logActivity, showToast]
  );

  const deleteCoupon = useCallback(
    async (code: string) => {
      if (!isAdmin) return;
      try {
        await deleteDoc(doc(db, 'coupons', code));
        await logActivity(`Deleted coupon: ${code}`);
        showToast('কুপন মুছে ফেলা হয়েছে');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `coupons/${code}`);
      }
    },
    [isAdmin, logActivity, showToast]
  );

  const approveReview = useCallback(
    async (reviewId: string) => {
      if (!isAdmin) return;
      try {
        await updateDoc(doc(db, 'reviews', reviewId), {
          status: 'approved',
          updatedAt: serverTimestamp(),
        });
        await logActivity(`Approved review ${reviewId}`);
        showToast('রিভিউ প্রকাশিত হয়েছে');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `reviews/${reviewId}`);
      }
    },
    [isAdmin, logActivity, showToast]
  );

  const deleteReview = useCallback(
    async (reviewId: string) => {
      if (!isAdmin) return;
      try {
        await deleteDoc(doc(db, 'reviews', reviewId));
        await logActivity(`Deleted review ${reviewId}`);
        showToast('রিভিউ মুছে ফেলা হয়েছে');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `reviews/${reviewId}`);
      }
    },
    [isAdmin, logActivity, showToast]
  );

  const saveSiteConfig = useCallback(
    async (next: SiteConfig) => {
      if (!isAdmin) return;
      try {
        await setDoc(doc(db, 'siteConfig', 'public'), {
          ...next,
          updatedAt: serverTimestamp(),
        });
        writeCachedJson(SITE_CACHE_KEY, resolveSiteConfig(next));
        await logActivity('Updated site configuration');
        showToast('সাইট কনফিগারেশন সেভ হয়েছে');
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, 'siteConfig/public');
      }
    },
    [isAdmin, logActivity, showToast]
  );

  const addExpense = useCallback(
    async (label: string, amt: number) => {
      if (!isAdmin) return;
      const id = `exp_${Date.now().toString(36)}`;
      try {
        await setDoc(doc(db, 'expenses', id), {
          id,
          label: label.trim(),
          amt: Math.max(0, Number(amt) || 0),
          createdAt: serverTimestamp(),
        });
        await logActivity(`Added expense: ${label}`);
        showToast('খরচ যোগ হয়েছে');
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `expenses/${id}`);
      }
    },
    [isAdmin, logActivity, showToast]
  );

  const deleteExpense = useCallback(
    async (id: string) => {
      if (!isAdmin) return;
      try {
        await deleteDoc(doc(db, 'expenses', id));
        showToast('খরচ মুছে ফেলা হয়েছে');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `expenses/${id}`);
      }
    },
    [isAdmin, showToast]
  );

  const toggleSuspendUser = useCallback(
    async (student: UserProfile) => {
      if (!isAdmin) return;
      if (student.email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase()) {
        showToast('প্রাইমারি অ্যাডমিনকে সাসপেন্ড করা যাবে না');
        return;
      }
      try {
        await updateDoc(doc(db, 'users', student.uid), {
          suspended: !student.suspended,
          updatedAt: serverTimestamp(),
        });
        await logActivity(`${!student.suspended ? 'Suspended' : 'Restored'} user: ${student.email}`);
        showToast(!student.suspended ? 'ইউজার সাসপেন্ড করা হয়েছে' : 'ইউজার পুনরায় সক্রিয় হয়েছে');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${student.uid}`);
      }
    },
    [isAdmin, logActivity, showToast]
  );

  const toggleAdminRole = useCallback(
    async (student: UserProfile) => {
      if (!isAdmin || !user) return;
      if (student.email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase() || student.uid === user.uid) {
        showToast('নিজের বা প্রাইমারি অ্যাডমিনের রোল পরিবর্তন করা যাবে না');
        return;
      }
      const nextRole: UserRole = student.role === 'admin' ? 'student' : 'admin';
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'users', student.uid), {
          role: nextRole,
          updatedAt: serverTimestamp(),
        });
        if (nextRole === 'admin') {
          batch.set(doc(db, 'admins', student.uid), {
            uid: student.uid,
            email: student.email || 'admin@learnbiz.local',
            name: student.displayName,
            grantedBy: user.uid,
            createdAt: serverTimestamp(),
          });
        } else {
          batch.delete(doc(db, 'admins', student.uid));
        }
        await batch.commit();
        await logActivity(`Role changed for ${student.email} -> ${nextRole}`);
        showToast(`রোল "${nextRole}" এ পরিবর্তন হয়েছে`);
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `users/${student.uid}`);
      }
    },
    [isAdmin, user, logActivity, showToast]
  );

  const saveAiConfig = useCallback(
    async (next: AiConfig) => {
      if (!isAdmin) return;
      const cleanBotName = next.botName.trim().slice(0, 60) || DEFAULT_AI_CONFIG.botName;
      const cleanWelcome = next.welcomeMsg.trim().slice(0, 500) || DEFAULT_AI_CONFIG.welcomeMsg;
      const cleanRules = (next.systemRules || '').trim().slice(0, 4000);
      const cleanPrompts = (next.suggestedPrompts || [])
        .map((p) => p.trim().slice(0, 120))
        .filter(Boolean)
        .slice(0, 6);

      try {
        await setDoc(doc(db, 'aiConfig', 'public'), {
          enabled: Boolean(next.enabled),
          botName: cleanBotName,
          welcomeMsg: cleanWelcome,
          systemRules: cleanRules,
          suggestedPrompts: cleanPrompts,
          updatedAt: serverTimestamp(),
        });
        writeCachedJson(AI_CONFIG_CACHE_KEY, {
          enabled: Boolean(next.enabled),
          botName: cleanBotName,
          welcomeMsg: cleanWelcome,
          systemRules: cleanRules,
          suggestedPrompts: cleanPrompts,
        });
        await logActivity('Updated AI Agent configuration');
        showToast('AI এজেন্ট সেটিংস সেভ হয়েছে');
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, 'aiConfig/public');
      }
    },
    [isAdmin, logActivity, showToast]
  );

  const saveAiCorrection = useCallback(
    async (correction: { id?: string; question: string; answer: string; active: boolean }) => {
      if (!isAdmin) return;
      const id =
        correction.id && /^[a-zA-Z0-9_-]{1,128}$/.test(correction.id)
          ? correction.id
          : `corr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const cleanQuestion = correction.question.trim().slice(0, 400);
      const cleanAnswer = correction.answer.trim().slice(0, 2000);
      if (!cleanQuestion || !cleanAnswer) {
        showToast('প্রশ্ন এবং সঠিক উত্তর দুটিই লিখুন');
        return;
      }

      try {
        const ref = doc(db, 'aiCorrections', id);
        const snap = await getDoc(ref);
        await setDoc(ref, {
          id,
          question: cleanQuestion,
          answer: cleanAnswer,
          active: Boolean(correction.active),
          createdAt: snap.exists() ? snap.data().createdAt : serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await logActivity(`${snap.exists() ? 'Updated' : 'Added'} AI correction: ${cleanQuestion.slice(0, 60)}`);
        showToast('AI উত্তর সংশোধন সেভ হয়েছে');
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `aiCorrections/${id}`);
      }
    },
    [isAdmin, logActivity, showToast]
  );

  const deleteAiCorrection = useCallback(
    async (id: string) => {
      if (!isAdmin) return;
      try {
        await deleteDoc(doc(db, 'aiCorrections', id));
        await logActivity(`Deleted AI correction ${id}`);
        showToast('সংশোধনটি মুছে ফেলা হয়েছে');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `aiCorrections/${id}`);
      }
    },
    [isAdmin, logActivity, showToast]
  );

  const recordAiChatLog = useCallback(
    async (params: { question: string; answer: string; recommendedIds: string[] }) => {
      if (!user) return;
      const id = `chat_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const cleanQ = params.question.trim().slice(0, 500);
      const cleanA = params.answer.trim().slice(0, 3000);
      if (!cleanQ || !cleanA) return;
      const recIds = (params.recommendedIds || [])
        .map((x) => String(x || '').trim())
        .filter(Boolean)
        .slice(0, 5);

      try {
        await setDoc(doc(db, 'aiChatLogs', id), {
          id,
          userId: user.uid,
          userName: (profile?.displayName || user.displayName || 'Student').slice(0, 120),
          question: cleanQ,
          answer: cleanA,
          recommendedIds: recIds,
          resolved: false,
          createdAt: serverTimestamp(),
        });
      } catch {
        // non-blocking log write
      }
    },
    [user, profile]
  );

  const markAiChatLogResolved = useCallback(
    async (id: string, resolved: boolean) => {
      if (!isAdmin) return;
      try {
        await updateDoc(doc(db, 'aiChatLogs', id), {
          resolved: Boolean(resolved),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `aiChatLogs/${id}`);
      }
    },
    [isAdmin]
  );

  const deleteAiChatLog = useCallback(
    async (id: string) => {
      if (!isAdmin) return;
      try {
        await deleteDoc(doc(db, 'aiChatLogs', id));
        showToast('চ্যাট লগ মুছে ফেলা হয়েছে');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `aiChatLogs/${id}`);
      }
    },
    [isAdmin, showToast]
  );

  const value: AppContextValue = {
    user,
    profile,
    role,
    isAdmin,
    authReady,
    siteLoaded,
    backendReady,
    theme,
    toggleTheme,
    route,
    navigate,
    site,
    products,
    reviews,
    orders,
    enrollments,
    coupons,
    students,
    expenses,
    logs,
    aiConfig,
    aiCorrections,
    aiChatLogs,
    toastMsg,
    showToast,
    hasPasswordProvider,
    authError,
    clearAuthError,
    loginWithGoogle,
    loginWithEmail,
    registerWithEmail,
    sendForgotPasswordEmail,
    logout,
    updateUserProfile,
    changeUserPassword,
    sendResetPasswordEmail,
    formatPrice,
    getEnrolledCount,
    getUserEnrollment,
    getUserPendingOrder,
    toggleLessonComplete,
    markLessonCompleted,
    submitReview,
    validateCoupon,
    completeOnlineEnrollment,
    submitManualEnrollment,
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
    recordAiChatLog,
    markAiChatLogResolved,
    deleteAiChatLog,
    checkoutTarget,
    setCheckoutTarget,
    authPromptOpen,
    setAuthPromptOpen,
    fetchCourseVideoMap,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
