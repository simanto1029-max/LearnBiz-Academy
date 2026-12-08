import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import fs from 'node:fs';
import path from 'node:path';

interface FirebaseClientConfig {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId: string;
}

interface CatalogFaq {
  q: string;
  a: string;
}

interface CatalogModule {
  title: string;
  lessons: { title: string; duration: number; preview?: boolean }[];
}

interface CatalogProduct {
  id: string;
  type: 'course' | 'master' | 'ebook' | 'template';
  title: string;
  desc: string;
  price: number;
  oldPrice: number | null;
  badges: string;
  who: string;
  level: string;
  size: string;
  lang: string;
  fileName: string;
  fileUrl: string;
  outcomes: string[];
  modules: CatalogModule[];
  faq: CatalogFaq[];
  published: boolean;
}

interface CatalogSiteConfig {
  sn: string;
  fn: string;
  fm: string;
  ph: string;
  em: string;
  ad: string;
  cur: string;
  payinfo: string;
  faq: CatalogFaq[];
  ann: {
    on: boolean;
    text: string;
    link: string;
  };
}

interface CatalogAiConfig {
  enabled: boolean;
  botName: string;
  welcomeMsg: string;
  systemRules: string;
  suggestedPrompts: string[];
}

interface CatalogAiCorrection {
  id: string;
  question: string;
  answer: string;
  active: boolean;
}

interface LiveContextSnapshot {
  fetchedAt: number;
  site: CatalogSiteConfig;
  aiConfig: CatalogAiConfig;
  products: CatalogProduct[];
  corrections: CatalogAiCorrection[];
}

export interface ChatTurnInput {
  role: 'user' | 'assistant';
  text: string;
}

export interface AiChatHttpResponse {
  status: number;
  body: Record<string, unknown>;
}

const PUBLIC_FIREBASE_CONFIG_FALLBACK: FirebaseClientConfig = {
  projectId: 'gen-lang-client-0404816387',
  apiKey: 'AIzaSyDs5Hy9bjsiDxrAAePMlBYPOT8Jk3LlPlA',
  firestoreDatabaseId: 'ai-studio-628372fa-e8b6-43e4-8a85-4c0d088cfa97',
};

const DEFAULT_FALLBACK_SITE: CatalogSiteConfig = {
  sn: 'LearnBiz',
  fn: 'সিমান্ত রহমান, প্রতিষ্ঠাতা ও প্রধান প্রশিক্ষক',
  fm: 'সঠিক গাইডলাইন ও প্র্যাক্টিক্যাল কাজের মাধ্যমে ডিজিটাল বিজনেস ও স্কিল ডেভেলপমেন্ট।',
  ph: '+880 1700-000000',
  em: 'hello@learnbizacademy.com',
  ad: 'বনানী, ঢাকা-১২১৩, বাংলাদেশ',
  cur: '৳',
  payinfo:
    'অনলাইন পেমেন্ট (bKash, Nagad, Rocket, Card) ব্যবহার করলে তাৎক্ষণিক অ্যাক্সেস পাবেন।',
  faq: [
    {
      q: 'কোর্স কেনার পর কীভাবে অ্যাক্সেস পাব?',
      a: 'অনলাইন পেমেন্ট সফল হওয়ার সাথে সাথেই আপনার স্টুডেন্ট ড্যাশবোর্ডে কোর্স আনলক হয়ে যাবে।',
    },
    {
      q: 'eBook এবং টেমপ্লেট কীভাবে ডাউনলোড করব?',
      a: 'স্টুডেন্ট ড্যাশবোর্ডের My Learning ট্যাব বা প্রোডাক্ট পেজ থেকে সরাসরি ডাউনলোড করতে পারবেন।',
    },
  ],
  ann: {
    on: false,
    text: '',
    link: '/courses',
  },
};

const DEFAULT_FALLBACK_AI_CONFIG: CatalogAiConfig = {
  enabled: true,
  botName: 'LearnBiz AI Assistant',
  welcomeMsg:
    'আসসালামু আলাইকুম! আমি LearnBiz Academy-এর AI সহকারী। আমাদের কোর্স, eBook, PDF গাইড বা পেমেন্ট সম্পর্কে যেকোনো প্রশ্ন করতে পারেন।',
  systemRules: '',
  suggestedPrompts: [
    'কোন কোন কোর্স এখন পাওয়া যাচ্ছে?',
    'ফ্রি কোন eBook বা রিসোর্স আছে?',
    'কোর্স কেনার পর কীভাবে ডাউনলোড বা অ্যাক্সেস পাব?',
  ],
};

const DEFAULT_FALLBACK_PRODUCTS: CatalogProduct[] = [
  {
    id: '1',
    type: 'course',
    title: 'ই-কমার্স স্টার্টার কোর্স',
    desc: 'প্রোডাক্ট রিসার্চ থেকে স্টোর সেটআপ ও প্রথম ১০০ অর্ডার পর্যন্ত প্র্যাক্টিক্যাল কোর্স।',
    price: 1999,
    oldPrice: 3499,
    badges: 'FULL COURSE, RECORDED',
    who: 'সিমান্ত রহমান',
    level: 'বিগিনার থেকে ইন্টারমিডিয়েট',
    size: '১২+ ঘণ্টা ভিডিও',
    lang: 'বাংলা',
    fileName: '',
    fileUrl: '',
    outcomes: ['প্রোডাক্ট রিসার্চ', 'সাপ্লায়ার সোর্সিং', 'ল্যান্ডিং পেজ ও অ্যাডস'],
    modules: [],
    faq: [],
    published: true,
  },
  {
    id: '2',
    type: 'course',
    title: 'ডিজিটাল মার্কেটিং ও অ্যাডস মাস্টারি',
    desc: 'কনটেন্ট ফানেল, মেটা অ্যাডস টার্গেটিং ও পিক্সেল ট্র্যাকিং গাইডলাইন।',
    price: 2499,
    oldPrice: 3999,
    badges: 'FULL COURSE, RECORDED',
    who: 'সিমান্ত রহমান',
    level: 'সব লেভেল',
    size: '১০+ ঘণ্টা ভিডিও',
    lang: 'বাংলা',
    fileName: '',
    fileUrl: '',
    outcomes: ['মার্কেটিং ফানেল', 'Facebook & Instagram Ads', 'ROAS অপ্টিমাইজেশন'],
    modules: [],
    faq: [],
    published: true,
  },
  {
    id: '3',
    type: 'master',
    title: 'ব্র্যান্ড স্কেলিং মাস্টারক্লাস',
    desc: 'লাইভ কেস স্টাডি রেকর্ডিং ও প্রশ্নোত্তর সেশন।',
    price: 2999,
    oldPrice: 4500,
    badges: 'MASTERCLASS, LIVE RECORDED',
    who: 'তানভীর আহমেদ',
    level: 'ইন্টারমিডিয়েট',
    size: '৬ ঘণ্টা লাইভ সেশন',
    lang: 'বাংলা',
    fileName: '',
    fileUrl: '',
    outcomes: ['ব্র্যান্ড গ্রোথ কেস', 'টিম বিল্ডিং', 'রিপিট সেলস অটোমেশন'],
    modules: [],
    faq: [],
    published: true,
  },
  {
    id: '4',
    type: 'ebook',
    title: '৬০ দিনের অ্যাকশন ওয়ার্কবুক',
    desc: 'প্রতিদিনের চেকলিস্ট ও মার্কেটিং অ্যাকশন প্ল্যানসহ PDF গাইড।',
    price: 499,
    oldPrice: 999,
    badges: 'PDF DOWNLOAD',
    who: 'সিমান্ত রহমান',
    level: 'সব লেভেল',
    size: '১৪৮ পৃষ্ঠা PDF',
    lang: 'বাংলা',
    fileName: '60-Day-Action-Workbook.pdf',
    fileUrl: '',
    outcomes: ['৬০ দিনের রুটিন', 'লঞ্চ চেকলিস্ট', 'বাজেট ট্র্যাকিং'],
    modules: [],
    faq: [],
    published: true,
  },
];

let cachedSnapshot: LiveContextSnapshot | null = null;
const CACHE_TTL_MS = 15_000;

const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 15;
const rateBuckets = new Map<string, number[]>();

function checkRateLimit(clientIp: string): boolean {
  const now = Date.now();
  if (rateBuckets.size > 500) {
    for (const [k, stamps] of rateBuckets.entries()) {
      const fresh = stamps.filter((t) => now - t < RATE_WINDOW_MS);
      if (fresh.length === 0) rateBuckets.delete(k);
      else rateBuckets.set(k, fresh);
    }
  }
  const existing = rateBuckets.get(clientIp) || [];
  const valid = existing.filter((t) => now - t < RATE_WINDOW_MS);
  if (valid.length >= RATE_MAX_REQUESTS) {
    rateBuckets.set(clientIp, valid);
    return false;
  }
  valid.push(now);
  rateBuckets.set(clientIp, valid);
  return true;
}

function readFirebaseConfig(): FirebaseClientConfig {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const raw = fs.readFileSync(cfgPath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<FirebaseClientConfig>;
      if (parsed.projectId && parsed.apiKey && parsed.firestoreDatabaseId) {
        return {
          projectId: parsed.projectId,
          apiKey: parsed.apiKey,
          firestoreDatabaseId: parsed.firestoreDatabaseId,
        };
      }
    }
  } catch {
    // use fallback below
  }
  return PUBLIC_FIREBASE_CONFIG_FALLBACK;
}

interface FirestoreFieldValue {
  stringValue?: string;
  integerValue?: string | number;
  doubleValue?: number;
  booleanValue?: boolean;
  nullValue?: null;
  timestampValue?: string;
  arrayValue?: { values?: FirestoreFieldValue[] };
  mapValue?: { fields?: Record<string, FirestoreFieldValue> };
}

function decodeFsValue(val: FirestoreFieldValue | undefined): unknown {
  if (!val || typeof val !== 'object') return undefined;
  if ('stringValue' in val) return val.stringValue ?? '';
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('nullValue' in val) return null;
  if ('timestampValue' in val) return val.timestampValue;
  if ('arrayValue' in val) {
    return (val.arrayValue?.values || []).map((item) => decodeFsValue(item));
  }
  if ('mapValue' in val) {
    return decodeFsFields(val.mapValue?.fields);
  }
  return undefined;
}

function decodeFsFields(fields?: Record<string, FirestoreFieldValue>): Record<string, unknown> {
  if (!fields) return {};
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(fields)) {
    out[k] = decodeFsValue(v);
  }
  return out;
}

async function fetchFsDoc(
  cfg: FirebaseClientConfig,
  docPath: string
): Promise<Record<string, unknown> | null> {
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(cfg.projectId)}/databases/${encodeURIComponent(cfg.firestoreDatabaseId)}/documents/${docPath}?key=${encodeURIComponent(cfg.apiKey)}`;
  const res = await fetch(url, { method: 'GET' });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Firestore GET ${docPath} failed (${res.status})`);
  const data = (await res.json()) as { fields?: Record<string, FirestoreFieldValue> };
  return decodeFsFields(data.fields);
}

async function runFsBoolQuery(
  cfg: FirebaseClientConfig,
  collectionId: string,
  boolField: string
): Promise<Array<{ id: string; data: Record<string, unknown> }>> {
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(cfg.projectId)}/databases/${encodeURIComponent(cfg.firestoreDatabaseId)}/documents:runQuery?key=${encodeURIComponent(cfg.apiKey)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId }],
        where: {
          fieldFilter: {
            field: { fieldPath: boolField },
            op: 'EQUAL',
            value: { booleanValue: true },
          },
        },
        limit: 100,
      },
    }),
  });
  if (!res.ok) throw new Error(`Firestore query ${collectionId} failed (${res.status})`);
  const rows = (await res.json()) as Array<{
    document?: { name?: string; fields?: Record<string, FirestoreFieldValue> };
  }>;
  const out: Array<{ id: string; data: Record<string, unknown> }> = [];
  for (const row of rows) {
    if (!row.document?.fields) continue;
    const nameParts = (row.document.name || '').split('/');
    const docId = nameParts[nameParts.length - 1] || '';
    out.push({ id: docId, data: decodeFsFields(row.document.fields) });
  }
  return out;
}

function normalizeSite(raw: Record<string, unknown> | null): CatalogSiteConfig {
  if (!raw) return DEFAULT_FALLBACK_SITE;
  const rawAnn = (raw.ann && typeof raw.ann === 'object' ? raw.ann : {}) as Record<string, unknown>;
  const rawFaq = Array.isArray(raw.faq) ? raw.faq : DEFAULT_FALLBACK_SITE.faq;
  return {
    sn: String(raw.sn || DEFAULT_FALLBACK_SITE.sn),
    fn: String(raw.fn || DEFAULT_FALLBACK_SITE.fn),
    fm: String(raw.fm || DEFAULT_FALLBACK_SITE.fm),
    ph: String(raw.ph || DEFAULT_FALLBACK_SITE.ph),
    em: String(raw.em || DEFAULT_FALLBACK_SITE.em),
    ad: String(raw.ad || DEFAULT_FALLBACK_SITE.ad),
    cur: String(raw.cur || '৳'),
    payinfo: String(raw.payinfo || DEFAULT_FALLBACK_SITE.payinfo),
    faq: rawFaq
      .filter((f): f is Record<string, unknown> => Boolean(f && typeof f === 'object'))
      .map((f) => ({ q: String(f.q || ''), a: String(f.a || '') }))
      .filter((f) => f.q && f.a),
    ann: {
      on: Boolean(rawAnn.on),
      text: String(rawAnn.text || ''),
      link: String(rawAnn.link || '/courses'),
    },
  };
}

function normalizeAiConfig(raw: Record<string, unknown> | null): CatalogAiConfig {
  if (!raw) return DEFAULT_FALLBACK_AI_CONFIG;
  const prompts = Array.isArray(raw.suggestedPrompts)
    ? raw.suggestedPrompts.map((p) => String(p || '').trim()).filter(Boolean).slice(0, 6)
    : DEFAULT_FALLBACK_AI_CONFIG.suggestedPrompts;
  return {
    enabled: raw.enabled === undefined ? true : Boolean(raw.enabled),
    botName: String(raw.botName || DEFAULT_FALLBACK_AI_CONFIG.botName),
    welcomeMsg: String(raw.welcomeMsg || DEFAULT_FALLBACK_AI_CONFIG.welcomeMsg),
    systemRules: String(raw.systemRules || ''),
    suggestedPrompts: prompts,
  };
}

function normalizeProduct(docId: string, d: Record<string, unknown>): CatalogProduct {
  const rawType = String(d.type || 'course');
  const type: CatalogProduct['type'] =
    rawType === 'master' || rawType === 'ebook' || rawType === 'template' ? rawType : 'course';

  const modules = Array.isArray(d.modules)
    ? d.modules
        .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === 'object'))
        .map((m) => ({
          title: String(m.title || ''),
          lessons: Array.isArray(m.lessons)
            ? m.lessons
                .filter((l): l is Record<string, unknown> => Boolean(l && typeof l === 'object'))
                .map((l) => ({
                  title: String(l.title || ''),
                  duration: Number(l.duration || 0),
                  preview: Boolean(l.preview),
                }))
            : [],
        }))
    : [];

  const faq = Array.isArray(d.faq)
    ? d.faq
        .filter((f): f is Record<string, unknown> => Boolean(f && typeof f === 'object'))
        .map((f) => ({ q: String(f.q || ''), a: String(f.a || '') }))
        .filter((f) => f.q && f.a)
    : [];

  const outcomes = Array.isArray(d.outcomes)
    ? d.outcomes.map((o) => String(o || '').trim()).filter(Boolean)
    : [];

  return {
    id: String(d.id || docId),
    type,
    title: String(d.title || ''),
    desc: String(d.desc || ''),
    price: Number(d.price ?? 0),
    oldPrice: d.oldPrice !== null && d.oldPrice !== undefined ? Number(d.oldPrice) : null,
    badges: String(d.badges || ''),
    who: String(d.who || ''),
    level: String(d.level || ''),
    size: String(d.size || ''),
    lang: String(d.lang || 'বাংলা'),
    fileName: String(d.fileName || ''),
    fileUrl: String(d.fileUrl || ''),
    outcomes,
    modules,
    faq,
    published: Boolean(d.published),
  };
}

async function fetchLiveCatalogContext(forceRefresh = false): Promise<LiveContextSnapshot> {
  const now = Date.now();
  if (!forceRefresh && cachedSnapshot && now - cachedSnapshot.fetchedAt < CACHE_TTL_MS) {
    return cachedSnapshot;
  }

  const cfg = readFirebaseConfig();

  try {
    const [siteRaw, aiRaw, productRows, correctionRows] = await Promise.all([
      fetchFsDoc(cfg, 'siteConfig/public').catch(() => null),
      fetchFsDoc(cfg, 'aiConfig/public').catch(() => null),
      runFsBoolQuery(cfg, 'products', 'published').catch(() => []),
      runFsBoolQuery(cfg, 'aiCorrections', 'active').catch(() => []),
    ]);

    const normalizedProducts = productRows
      .map((r) => normalizeProduct(r.id, r.data))
      .filter((p) => p.title && p.published);

    const products =
      normalizedProducts.length > 0
        ? normalizedProducts
        : siteRaw
          ? []
          : DEFAULT_FALLBACK_PRODUCTS;

    const corrections: CatalogAiCorrection[] = correctionRows
      .map((r) => ({
        id: String(r.data.id || r.id),
        question: String(r.data.question || '').trim(),
        answer: String(r.data.answer || '').trim(),
        active: Boolean(r.data.active),
      }))
      .filter((c) => c.active && c.question && c.answer);

    const snapshot: LiveContextSnapshot = {
      fetchedAt: now,
      site: normalizeSite(siteRaw),
      aiConfig: normalizeAiConfig(aiRaw),
      products,
      corrections,
    };
    cachedSnapshot = snapshot;
    return snapshot;
  } catch (err) {
    console.warn('Live catalog fetch note:', err);
    if (cachedSnapshot) return cachedSnapshot;
    return {
      fetchedAt: now,
      site: DEFAULT_FALLBACK_SITE,
      aiConfig: DEFAULT_FALLBACK_AI_CONFIG,
      products: DEFAULT_FALLBACK_PRODUCTS,
      corrections: [],
    };
  }
}

function buildSystemInstruction(ctx: LiveContextSnapshot): string {
  const { site, aiConfig, products, corrections } = ctx;
  const cur = site.cur || '৳';

  const productCatalogText =
    products.length === 0
      ? 'বর্তমানে কোনো পাবলিশড কোর্স বা ডিজিটাল প্রোডাক্ট নেই।'
      : products
          .map((p, idx) => {
            const pathSlug = p.type === 'ebook' ? `/ebook/${p.id}` : `/course/${p.id}`;
            const priceLabel = p.price <= 0 ? 'Free (ফ্রি)' : `${cur}${p.price}`;
            const oldPriceLabel =
              p.oldPrice && p.oldPrice > p.price ? ` (আগের দাম: ${cur}${p.oldPrice})` : '';
            const hasFile = Boolean(p.fileUrl || p.fileName);
            const moduleLines =
              p.modules.length > 0
                ? p.modules
                    .map(
                      (m) =>
                        `    - ${m.title}: ${m.lessons
                          .map((l) => `${l.title}${l.preview ? ' [Free Preview]' : ''}`)
                          .join(', ')}`
                    )
                    .join('\n')
                : '    - (ভিডিও মডিউল নেই / ডাউনলোডেবল ডিজিটাল রিসোর্স)';
            const faqLines =
              p.faq.length > 0
                ? p.faq.map((f) => `    - প্র: ${f.q} | উ: ${f.a}`).join('\n')
                : '';

            return [
              `[${idx + 1}] ID="${p.id}" | Type=${p.type} | Page=${pathSlug}`,
              `  Title: ${p.title}`,
              `  Price: ${priceLabel}${oldPriceLabel} | Level: ${p.level} | Size/Duration: ${p.size} | Language: ${p.lang}`,
              `  Mentor/Author: ${p.who} | Badges: ${p.badges}`,
              `  Downloadable File / PDF: ${hasFile ? `হ্যাঁ (${p.fileName || 'PDF/Resource'})` : 'না'}`,
              `  Description: ${p.desc}`,
              p.outcomes.length ? `  Outcomes: ${p.outcomes.join('; ')}` : '',
              `  Curriculum:\n${moduleLines}`,
              faqLines ? `  Product FAQ:\n${faqLines}` : '',
            ]
              .filter(Boolean)
              .join('\n');
          })
          .join('\n\n');

  const correctionsSection =
    corrections.length > 0
      ? corrections
          .map(
            (c, i) =>
              `(${i + 1}) বিষয়/প্রশ্ন: ${c.question}\n    সঠিক উত্তর (অ্যাডমিন নির্ধারিত): ${c.answer}`
          )
          .join('\n')
      : 'কোনো বিশেষ Q&A ওভাররাইড সেট করা নেই।';

  const siteFaqSection = site.faq.length
    ? site.faq.map((f) => `- প্র: ${f.q} => উ: ${f.a}`).join('\n')
    : '';

  return `You are "${aiConfig.botName}", the official helpful course advisor and customer support assistant for "${site.sn} Academy".

=== CORE INSTRUCTIONS ===
1. Answer naturally, politely, and concisely in the user's language (usually Bengali or Banglish; use English if the user writes in English).
2. Always base your answers STRICTLY on the live website catalog, site settings, and Admin Corrections below.
3. PRIORITY #1 — ADMIN CORRECTIONS & Q&A OVERRIDES: Before answering, check the "ADMIN CORRECTIONS" section below. If the visitor's question relates to any topic or question there, you MUST follow the Admin's exact answer and never contradict it.
4. Do NOT invent courses, PDFs, prices, coupons, or promises that are not listed below. If a user asks about something not currently published in the live catalog, politely tell them it is not currently listed on the website, and suggest relevant published alternatives or invite them to contact support (${site.ph}, ${site.em}).
5. Include clickable product cards by placing up to 3 exact product "ID" strings from the LIVE CATALOG into \`recommendedProductIds\`. Only put IDs that exist verbatim in the LIVE CATALOG.
6. Keep answers clean and easy to read on mobile (short paragraphs or bullet points, max ~180 words unless detailed syllabus is requested).

${aiConfig.systemRules ? `=== ADMIN CUSTOM BEHAVIOR RULES ===\n${aiConfig.systemRules}\n` : ''}
=== PRIORITY #1: ADMIN CORRECTIONS (MUST FOLLOW FIRST) ===
${correctionsSection}

=== BRAND, MENTOR & SUPPORT INFO ===
- Brand: ${site.sn} Academy
- Founder / Chief Mentor: ${site.fn}
- About: ${site.fm}
- Support Phone / WhatsApp: ${site.ph}
- Support Email: ${site.em}
- Address: ${site.ad}
- Payment Info: ${site.payinfo}
${site.ann.on && site.ann.text ? `- Active Site Announcement / Promo: ${site.ann.text}` : ''}
${siteFaqSection ? `- General Site FAQ:\n${siteFaqSection}` : ''}

=== LIVE PUBLISHED CATALOG (${products.length} items) ===
${productCatalogText}`;
}

function isTransientOrUnavailableError(err: unknown): boolean {
  const obj = err as { status?: number; message?: string; name?: string };
  const status = Number(obj?.status || 0);
  const msg = String(obj?.message || obj?.name || '').toUpperCase();
  return (
    status === 503 ||
    status === 500 ||
    status === 504 ||
    status === 429 ||
    status === 404 ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('HIGH DEMAND') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('NOT_FOUND') ||
    msg.includes('ABORT') ||
    msg.includes('DEADLINE') ||
    msg.includes('TIMEOUT')
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function normalizeSecretEnv(raw: string | undefined): string {
  return String(raw || '')
    .trim()
    .replace(/^['"]+|['"]+$/g, '')
    .trim();
}

interface ProviderError extends Error {
  status?: number;
  provider?: 'openai' | 'gemini';
}

async function generateWithOpenAI(
  openAiKey: string,
  systemInstruction: string,
  history: ChatTurnInput[],
  userPrompt: string
): Promise<{ text: string; modelUsed: string }> {
  const preferredModel = normalizeSecretEnv(process.env.OPENAI_MODEL) || 'gpt-4o-mini';
  const candidateModels = Array.from(new Set([preferredModel, 'gpt-4o-mini', 'gpt-4.1-mini']));

  const messages = [
    { role: 'system', content: systemInstruction },
    ...history.map((turn) => ({
      role: turn.role === 'assistant' ? 'assistant' : 'user',
      content: turn.text,
    })),
    { role: 'user', content: userPrompt },
  ];

  let lastError: ProviderError | undefined;

  for (let idx = 0; idx < candidateModels.length; idx++) {
    const model = candidateModels[idx];
    if (idx > 0) await sleep(350);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12_000);
    const attemptStart = Date.now();

    try {
      const resp = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openAiKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model,
          messages,
          temperature: 0.35,
          max_tokens: 700,
          response_format: {
            type: 'json_schema',
            json_schema: {
              name: 'learnbiz_ai_reply',
              strict: true,
              schema: {
                type: 'object',
                additionalProperties: false,
                properties: {
                  reply: {
                    type: 'string',
                    description:
                      'Helpful response to the visitor based on the live website catalog.',
                  },
                  recommendedProductIds: {
                    type: 'array',
                    items: { type: 'string' },
                    description: 'Up to 3 exact product IDs from the live published catalog.',
                  },
                },
                required: ['reply', 'recommendedProductIds'],
              },
            },
          },
        }),
      });

      const payload = (await resp.json().catch(() => ({}))) as {
        choices?: Array<{ message?: { content?: string | null } }>;
        error?: { message?: string; code?: string; type?: string };
      };

      if (!resp.ok) {
        const errMsg = payload?.error?.message || `OpenAI HTTP ${resp.status}`;
        const err = new Error(errMsg) as ProviderError;
        err.status = resp.status;
        err.provider = 'openai';
        console.warn(
          `[ai-chat] openai attempt ${idx + 1} (${model}) failed in ${Date.now() - attemptStart}ms:`,
          resp.status,
          errMsg.slice(0, 140)
        );
        lastError = err;
        // Retry another OpenAI model only on model-not-found or transient 5xx
        if (resp.status === 404 || resp.status >= 500) {
          continue;
        }
        throw err;
      }

      const content = String(payload?.choices?.[0]?.message?.content || '').trim();
      if (content) {
        return { text: content, modelUsed: model };
      }

      const emptyErr = new Error('Empty OpenAI response') as ProviderError;
      emptyErr.status = 502;
      emptyErr.provider = 'openai';
      lastError = emptyErr;
    } catch (err) {
      const pErr = err as ProviderError;
      pErr.provider = 'openai';
      if (!pErr.status && pErr.name === 'AbortError') {
        pErr.status = 504;
      }
      lastError = pErr;
      const shouldRetryModel =
        !pErr.status || pErr.status === 404 || pErr.status >= 500;
      if (!shouldRetryModel) {
        throw pErr;
      }
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError || new Error('OpenAI generation failed');
}

async function generateWithGemini(
  geminiKey: string,
  systemInstruction: string,
  history: ChatTurnInput[],
  userPrompt: string
): Promise<{ text: string; modelUsed: string }> {
  const ai = new GoogleGenAI({
    apiKey: geminiKey,
    httpOptions: {
      timeout: 12000,
      retryOptions: { attempts: 1 },
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const contents = [
    ...history.map((turn) => ({
      role: turn.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: turn.text }],
    })),
    {
      role: 'user',
      parts: [{ text: userPrompt }],
    },
  ];

  const responseSchema = {
    type: Type.OBJECT,
    properties: {
      reply: {
        type: Type.STRING,
        description: 'Helpful response to the visitor based on the live website catalog.',
      },
      recommendedProductIds: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description: 'Up to 3 exact product IDs from the live published catalog.',
      },
    },
    required: ['reply', 'recommendedProductIds'],
  };

  const attempts: Array<{ model: string; useLowThinking: boolean; delayMs: number }> = [
    { model: 'gemini-4-hydrogen', useLowThinking: true, delayMs: 0 },
    { model: 'gemini-3.1-flash-lite', useLowThinking: false, delayMs: 450 },
  ];

  const startedAt = Date.now();
  let lastError: unknown;
  for (let idx = 0; idx < attempts.length; idx++) {
    const attempt = attempts[idx];
    if (idx > 0 && Date.now() - startedAt > 13_500) {
      break;
    }
    if (attempt.delayMs > 0) await sleep(attempt.delayMs);
    const attemptStart = Date.now();
    try {
      const response = await ai.models.generateContent({
        model: attempt.model,
        contents,
        config: {
          systemInstruction,
          ...(attempt.useLowThinking
            ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
            : {}),
          responseMimeType: 'application/json',
          responseSchema,
        },
      });
      const text = (response.text ?? '').trim();
      if (text) {
        return { text, modelUsed: attempt.model };
      }
      lastError = new Error('Empty AI response');
    } catch (err) {
      lastError = err;
      const eObj = err as ProviderError;
      eObj.provider = 'gemini';
      console.warn(
        `[ai-chat] gemini attempt ${idx + 1} (${attempt.model}) failed in ${Date.now() - attemptStart}ms:`,
        eObj?.status || eObj?.name || 'ERR',
        String(eObj?.message || '').slice(0, 140)
      );
      if (!isTransientOrUnavailableError(err)) {
        throw err;
      }
    }
  }

  throw lastError;
}

export async function handleAiChatRequest(params: {
  clientIp: string;
  body: unknown;
}): Promise<AiChatHttpResponse> {
  if (!checkRateLimit(params.clientIp || 'unknown')) {
    return {
      status: 429,
      body: { error: 'অনেকগুলো অনুরোধ পাঠানো হয়েছে। অনুগ্রহ করে ১ মিনিট পর আবার চেষ্টা করুন।' },
    };
  }

  const rawBody = (
    typeof params.body === 'string'
      ? (() => {
          try {
            return JSON.parse(params.body);
          } catch {
            return {};
          }
        })()
      : params.body || {}
  ) as Record<string, unknown>;

  const message = String(rawBody.message || '').trim().slice(0, 500);
  if (!message) {
    return {
      status: 400,
      body: { error: 'অনুগ্রহ করে আপনার প্রশ্নটি লিখুন।' },
    };
  }

  const refreshContext = Boolean(rawBody.refreshContext);
  const currentPath = String(rawBody.currentPath || '/').trim().slice(0, 150);

  const rawHistory = Array.isArray(rawBody.history) ? rawBody.history : [];
  const history: ChatTurnInput[] = rawHistory
    .slice(-8)
    .filter((h): h is Record<string, unknown> => Boolean(h && typeof h === 'object'))
    .map((h) => ({
      role: (h.role === 'assistant' ? 'assistant' : 'user') as 'user' | 'assistant',
      text: String(h.text || '').trim().slice(0, 600),
    }))
    .filter((h) => h.text.length > 0);

  const liveCtx = await fetchLiveCatalogContext(refreshContext);

  if (!liveCtx.aiConfig.enabled && !refreshContext) {
    return {
      status: 403,
      body: { error: 'AI সাপোর্ট চ্যাট এই মুহূর্তে বন্ধ রাখা হয়েছে।' },
    };
  }

  const openAiKey = normalizeSecretEnv(
    process.env.OPENAI_API_KEY || process.env.OPENAI_KEY || process.env.openaiapikey
  );
  const rawGeminiKey = normalizeSecretEnv(
    process.env.GEMINI_API_KEY ||
      process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
      process.env.geminiapikey
  );
  const geminiKey =
    rawGeminiKey && rawGeminiKey !== 'MY_GEMINI_API_KEY' ? rawGeminiKey : '';

  if (!openAiKey && !geminiKey) {
    return {
      status: 503,
      body: {
        error:
          'সার্ভারে OPENAI_API_KEY বা GEMINI_API_KEY সেট করা নেই। অনুগ্রহ করে Vercel Environment Variables (অথবা Settings > Secrets)-এ কী যোগ করে Redeploy করুন।',
      },
    };
  }

  try {
    const systemInstruction = buildSystemInstruction(liveCtx);
    const userPrompt =
      currentPath && currentPath !== '/'
        ? `[Visitor is currently viewing page: ${currentPath}]\n${message}`
        : message;

    let result: { text: string; modelUsed: string };
    let providerUsed: 'openai' | 'gemini';

    if (openAiKey) {
      try {
        result = await generateWithOpenAI(openAiKey, systemInstruction, history, userPrompt);
        providerUsed = 'openai';
      } catch (openAiErr) {
        if (!geminiKey) {
          throw openAiErr;
        }
        console.warn('[ai-chat] OpenAI failed, automatically failing over to Gemini');
        result = await generateWithGemini(geminiKey, systemInstruction, history, userPrompt);
        providerUsed = 'gemini';
      }
    } else {
      result = await generateWithGemini(geminiKey, systemInstruction, history, userPrompt);
      providerUsed = 'gemini';
    }

    const { text: rawText, modelUsed } = result;

    let parsed: { reply?: string; recommendedProductIds?: unknown } = {};
    try {
      parsed = JSON.parse(rawText) as { reply?: string; recommendedProductIds?: unknown };
    } catch {
      parsed = { reply: rawText, recommendedProductIds: [] };
    }

    const reply = String(parsed.reply || '').trim() || rawText;
    const validIds = new Set(liveCtx.products.map((p) => p.id));
    const recommendedProductIds = Array.isArray(parsed.recommendedProductIds)
      ? Array.from(
          new Set(
            parsed.recommendedProductIds
              .map((id) => String(id || '').trim())
              .filter((id) => validIds.has(id))
          )
        ).slice(0, 3)
      : [];

    return {
      status: 200,
      body: {
        reply,
        recommendedProductIds,
        provider: providerUsed,
        model: modelUsed,
        catalogCount: liveCtx.products.length,
        correctionCount: liveCtx.corrections.length,
      },
    };
  } catch (error: unknown) {
    console.error('AI chat error:', error);
    const errObj = error as ProviderError;
    const status = Number(errObj?.status || 500);
    const msg = String(errObj?.message || errObj?.name || 'Unknown error').slice(0, 280);
    const upperMsg = msg.toUpperCase();
    const providerLabel = errObj?.provider === 'openai' ? 'OPENAI_API_KEY' : 'GEMINI_API_KEY';

    if (
      status === 401 ||
      status === 403 ||
      upperMsg.includes('API_KEY_INVALID') ||
      upperMsg.includes('API KEY NOT VALID') ||
      upperMsg.includes('INCORRECT API KEY') ||
      upperMsg.includes('INVALID_API_KEY') ||
      upperMsg.includes('PERMISSION_DENIED')
    ) {
      return {
        status: 502,
        body: {
          error: `${providerLabel} সঠিক নয় বা অনুমোদিত নয় (${status}): ${msg}`,
        },
      };
    }
    if (
      status === 429 ||
      upperMsg.includes('RESOURCE_EXHAUSTED') ||
      upperMsg.includes('INSUFFICIENT_QUOTA') ||
      upperMsg.includes('RATE_LIMIT')
    ) {
      return {
        status: 429,
        body: {
          error:
            errObj?.provider === 'openai'
              ? 'OpenAI অ্যাকাউন্টের কোটা বা বিলিং ব্যালেন্স শেষ হয়েছে (429)। OpenAI Billing/Quota যাচাই করুন।'
              : 'AI সার্ভিসের কোটা সাময়িকভাবে পূর্ণ হয়েছে (429)। Vercel-এ OPENAI_API_KEY যোগ করলে বা কিছুক্ষণ পর চেষ্টা করলে এটি সমাধান হবে।',
        },
      };
    }
    if (
      status === 503 ||
      status === 504 ||
      upperMsg.includes('UNAVAILABLE') ||
      upperMsg.includes('ABORT') ||
      upperMsg.includes('DEADLINE') ||
      upperMsg.includes('TIMEOUT')
    ) {
      return {
        status: 503,
        body: {
          error: 'AI সার্ভারে এখন সাময়িকভাবে অতিরিক্ত চাপ চলছে (503)। অনুগ্রহ করে কয়েক সেকেন্ড পর আবার চেষ্টা করুন।',
        },
      };
    }
    return {
      status: status >= 400 && status < 600 ? status : 500,
      body: {
        error: `AI উত্তর তৈরি করতে সমস্যা হয়েছে (${status}): ${msg}`,
      },
    };
  }
}

interface ServerlessReq {
  method?: string;
  body?: unknown;
  headers?: Record<string, string | string[] | undefined>;
  socket?: { remoteAddress?: string };
}

interface ServerlessRes {
  status: (code: number) => ServerlessRes;
  json: (payload: unknown) => void;
  setHeader: (name: string, value: string) => void;
}

export default async function handler(req: ServerlessReq, res: ServerlessRes) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const forwarded = req.headers?.['x-forwarded-for'];
  const clientIp = Array.isArray(forwarded)
    ? forwarded[0]
    : typeof forwarded === 'string'
      ? forwarded.split(',')[0].trim()
      : req.socket?.remoteAddress || 'vercel-client';

  const result = await handleAiChatRequest({
    clientIp,
    body: req.body,
  });

  res.status(result.status).json(result.body);
}
