import { CourseLesson, Product } from '../types';

export type StudentWorkspaceTab =
  | 'overview'
  | 'courses'
  | 'ebooks'
  | 'shop'
  | 'certificates'
  | 'orders'
  | 'reviews'
  | 'support'
  | 'profile';

export type AdminTab =
  | 'dash'
  | 'items'
  | 'ord'
  | 'cp'
  | 'fin'
  | 'stu'
  | 'con'
  | 'rev'
  | 'ann'
  | 'ai'
  | 'set'
  | 'log';

export function safeDecodeURIComponent(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Generates a clean, URL-safe slug from any English, mixed, or Unicode (Bengali) title.
 * Preserves letters/numbers/combining marks while stripping punctuation and collapsing hyphens.
 */
export function slugifyText(input: string): string {
  const normalized = (input || '')
    .normalize('NFC')
    .trim()
    .toLowerCase()
    .replace(/&/g, ' ')
    .replace(/\+/g, ' ')
    .replace(/['’"`]/g, '')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');

  return normalized;
}

/**
 * Returns a deterministic, collision-free URL slug for a product.
 * Example: "70+ Premium E-book" -> "70-premium-e-book".
 */
export function getProductSlug(product: Product, allProducts: Product[] = []): string {
  const base = slugifyText(product.title) || slugifyText(product.id) || product.id;
  if (!allProducts.length) return base;

  const sameBase = allProducts.filter((p) => (slugifyText(p.title) || slugifyText(p.id) || p.id) === base);
  if (sameBase.length <= 1) return base;

  const idx = sameBase.findIndex((p) => p.id === product.id);
  return idx > 0 ? `${base}-${idx + 1}` : base;
}

export function getProductUrl(product: Product, allProducts: Product[] = []): string {
  const slug = encodeURIComponent(getProductSlug(product, allProducts));
  if (product.type === 'ebook') return `/ebook/${slug}`;
  if (product.type === 'template') return `/shop/${slug}`;
  return `/course/${slug}`;
}

export function getCheckoutUrl(product: Product, allProducts: Product[] = []): string {
  const slug = encodeURIComponent(getProductSlug(product, allProducts));
  return `/checkout/${slug}`;
}

export function resolveProductByParam(param: string | undefined | null, allProducts: Product[]): Product | undefined {
  const raw = (param || '').trim();
  if (!raw || !allProducts.length) return undefined;

  const decoded = safeDecodeURIComponent(raw).trim();
  const decodedLower = decoded.toLowerCase();

  // 1. Exact ID match (preserves legacy random ID URLs & internal lookups)
  const byId = allProducts.find((p) => p.id === raw || p.id === decoded);
  if (byId) return byId;

  // 2. Exact unique slug match
  const bySlug = allProducts.find((p) => {
    const s = getProductSlug(p, allProducts);
    return s === decoded || s.toLowerCase() === decodedLower;
  });
  if (bySlug) return bySlug;

  // 3. Fallback normalized title match
  const targetNormalized = slugifyText(decoded);
  if (!targetNormalized) return undefined;
  return allProducts.find((p) => slugifyText(p.title) === targetNormalized);
}

export function getLessonSlug(lesson: CourseLesson, allLessons: CourseLesson[] = []): string {
  const base = slugifyText(lesson.title) || slugifyText(lesson.id) || lesson.id;
  if (!allLessons.length) return base;

  const sameBase = allLessons.filter((l) => (slugifyText(l.title) || slugifyText(l.id) || l.id) === base);
  if (sameBase.length <= 1) return base;

  const idx = sameBase.findIndex((l) => l.id === lesson.id);
  return idx > 0 ? `${base}-${idx + 1}` : base;
}

export function resolveLessonByParam(
  param: string | undefined | null,
  allLessons: CourseLesson[]
): CourseLesson | undefined {
  const raw = (param || '').trim();
  if (!raw || !allLessons.length) return undefined;

  const decoded = safeDecodeURIComponent(raw).trim();
  const decodedLower = decoded.toLowerCase();

  const byId = allLessons.find((l) => l.id === raw || l.id === decoded);
  if (byId) return byId;

  const bySlug = allLessons.find((l) => {
    const s = getLessonSlug(l, allLessons);
    return s === decoded || s.toLowerCase() === decodedLower;
  });
  if (bySlug) return bySlug;

  const targetNormalized = slugifyText(decoded);
  if (!targetNormalized) return undefined;
  return allLessons.find((l) => slugifyText(l.title) === targetNormalized);
}

export function getStudentDashboardUrl(options: {
  tab?: StudentWorkspaceTab;
  product?: Product | null;
  lesson?: CourseLesson | null;
  allProducts?: Product[];
}): string {
  const { tab, product, lesson, allProducts = [] } = options;

  if (product) {
    const productSlug = encodeURIComponent(getProductSlug(product, allProducts));
    if (product.type === 'ebook') {
      return `/dashboard/ebooks/${productSlug}`;
    }
    if (product.type === 'template') {
      return `/dashboard/shop/${productSlug}`;
    }
    if (lesson) {
      const allLessons = product.modules.flatMap((m) => m.lessons);
      const lessonSlug = encodeURIComponent(getLessonSlug(lesson, allLessons));
      return `/dashboard/courses/${productSlug}/${lessonSlug}`;
    }
    return `/dashboard/courses/${productSlug}`;
  }

  switch (tab) {
    case 'courses':
      return '/dashboard/courses';
    case 'ebooks':
      return '/dashboard/ebooks';
    case 'shop':
      return '/dashboard/shop';
    case 'certificates':
      return '/dashboard/certificates';
    case 'orders':
      return '/dashboard/orders';
    case 'reviews':
      return '/dashboard/reviews';
    case 'support':
      return '/dashboard/help';
    case 'profile':
      return '/dashboard/profile';
    case 'overview':
    default:
      return '/dashboard';
  }
}

export function getAdminUrl(options: {
  tab?: AdminTab;
  editProduct?: Product | null;
  isNewProduct?: boolean;
  allProducts?: Product[];
}): string {
  const { tab, editProduct, isNewProduct, allProducts = [] } = options;

  if (isNewProduct) {
    return '/admin/products/new';
  }
  if (editProduct) {
    const slug = encodeURIComponent(getProductSlug(editProduct, allProducts));
    return `/admin/products/${slug}`;
  }

  switch (tab) {
    case 'items':
      return '/admin/products';
    case 'ord':
      return '/admin/orders';
    case 'cp':
      return '/admin/coupons';
    case 'fin':
      return '/admin/finance';
    case 'stu':
      return '/admin/students';
    case 'con':
      return '/admin/content';
    case 'rev':
      return '/admin/reviews';
    case 'ann':
      return '/admin/announcements';
    case 'ai':
      return '/admin/ai-agent';
    case 'set':
      return '/admin/settings';
    case 'log':
      return '/admin/activity-log';
    case 'dash':
    default:
      return '/admin';
  }
}
