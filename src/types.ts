export type ProductType = 'course' | 'master' | 'ebook' | 'template';
export type OrderStatus = 'pending' | 'paid' | 'refunded' | 'failed';
export type UserRole = 'student' | 'admin';

export interface CourseLesson {
  id: string;
  title: string;
  duration: number;
  preview?: boolean;
  summary?: string;
  videoTitle?: string;
  videoUrl?: string;
  hasVideo?: boolean;
  resourceUrl?: string;
}

export interface CourseModule {
  title: string;
  badge?: string;
  lessons: CourseLesson[];
}

export interface ProductFAQ {
  q: string;
  a: string;
}

export interface ProductSections {
  cur?: boolean;
  faq?: boolean;
  author?: boolean;
  fb?: boolean;
  rel?: boolean;
  help?: boolean;
  how?: boolean;
  comm?: boolean;
  pay?: boolean;
}

export interface DigitalContentItem {
  id: string;
  title: string;
  description: string;
  meta?: string;
}

export interface Product {
  id: string;
  type: ProductType;
  title: string;
  desc: string;
  price: number;
  oldPrice?: number | null;
  badges: string;
  who: string;
  bio: string;
  level: string;
  size: string;
  lang: string;
  img: string;
  fileName?: string;
  fileUrl?: string;
  allowDownload?: boolean;
  allowOnlineRead?: boolean;
  ebookDetails?: string;
  digitalItems?: DigitalContentItem[];
  outcomes: string[];
  modules: CourseModule[];
  faq: ProductFAQ[];
  sections: ProductSections;
  offerEnd?: number | null;
  published: boolean;
  baseEnrolled: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CourseVideoVault {
  productId: string;
  isFree: boolean;
  lessons: Record<string, string>;
  updatedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Coupon {
  code: string;
  type: 'pct' | 'fix';
  val: number;
  exp: string;
  lim: number;
  itemId: string;
  used: number;
  active: boolean;
  createdAt?: unknown;
}

export interface Order {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  userPhone?: string;
  itemId: string;
  itemTitle: string;
  amount: number;
  couponCode?: string;
  method: string;
  trxId?: string;
  gatewayType: 'online' | 'manual' | 'admin';
  paymentToken?: string;
  status: OrderStatus;
  note?: string;
  createdAtMs: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Enrollment {
  id: string;
  userId: string;
  itemId: string;
  orderId: string;
  itemTitle: string;
  itemType: ProductType;
  status: 'active' | 'revoked';
  completedLessons: string[];
  progressPct: number;
  createdAtMs: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Review {
  id: string;
  itemId: string;
  userId: string;
  name: string;
  role?: string;
  rating: number;
  text: string;
  status: 'pending' | 'approved';
  verified: boolean;
  createdAtMs: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SiteConfig {
  sn: string;
  h1: string;
  h2: string;
  hp: string;
  fn: string;
  fm: string;
  ph: string;
  em: string;
  ad: string;
  howto: string;
  comm: string;
  cur: string;
  fee: number;
  color: string;
  seo: string;
  payinfo: string;
  fb: string;
  ig: string;
  yt: string;
  tt: string;
  himg: string;
  fimg: string;
  logo: string;
  faq: ProductFAQ[];
  ann: {
    on: boolean;
    text: string;
    link: string;
  };
}

export interface Expense {
  id: string;
  label: string;
  amt: number;
  createdAtMs: number;
}

export interface ActivityLog {
  id: string;
  action: string;
  actorUid: string;
  createdAtMs: number;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  phone?: string;
  photoURL?: string;
  role: UserRole;
  suspended: boolean;
  createdAtMs: number;
}

export interface AiConfig {
  enabled: boolean;
  botName: string;
  welcomeMsg: string;
  systemRules: string;
  suggestedPrompts: string[];
  updatedAt?: unknown;
}

export interface AiCorrection {
  id: string;
  question: string;
  answer: string;
  active: boolean;
  createdAtMs: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AiChatLog {
  id: string;
  userId: string;
  userName: string;
  question: string;
  answer: string;
  recommendedIds: string[];
  resolved: boolean;
  createdAtMs: number;
  createdAt?: unknown;
}
