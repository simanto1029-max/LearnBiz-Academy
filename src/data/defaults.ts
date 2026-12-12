import { AiConfig, Product, Review, SiteConfig } from '../types';

export const BOOTSTRAP_ADMIN_EMAIL = 'simanto1029@gmail.com';

export const BRAND_LOGO_IMG = '/assets/aistudio/AI_Background_Image_for_Page__1__74c001d0.png';
export const HERO_MENTOR_IMG = '/src/assets/images/hero_academy_mentor_1796298056529.jpg';
export const LEGACY_FOUNDER_PORTRAIT_IMG = '/src/assets/images/founder_portrait_1796298056548.jpg';
export const FOUNDER_PORTRAIT_IMG = '/assets/aistudio/Red_ghost_65befc83.jfif';

export function makeSvgCover(seed: number, label: string): string {
  const palettes = [
    ['#ff3b00', '#18181b'],
    ['#111827', '#ff3b00'],
    ['#e03300', '#ff7a18'],
    ['#1e293b', '#ff5722'],
    ['#9a1b00', '#111827'],
  ];
  const p = palettes[seed % palettes.length];
  const r = (seed * 37) % 60;
  let bars = '';
  for (let i = 0; i < 5; i++) {
    bars += `<rect x="${60 + i * 38}" y="${250 - i * 14 - r / 3}" width="22" height="${40 + i * 14}" rx="3"/>`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${p[0]}"/><stop offset="1" stop-color="${p[1]}"/></linearGradient></defs><rect width="640" height="360" fill="url(#g)"/><circle cx="${480 + r}" cy="${90 + r}" r="150" fill="#fff" opacity=".08"/><circle cx="${540 - r}" cy="300" r="90" fill="#fff" opacity=".1"/><path d="M40 300L160 ${220 - r}L260 260L380 ${150 + r / 2}L520 190" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="3"/><g fill="#fff" fill-opacity=".35">${bars}</g><text x="40" y="72" fill="#fff" font-family="sans-serif" font-size="22" font-weight="700" opacity=".9">${label.replace(/[<>&"]/g, '')}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  sn: 'LearnBiz',
  h1: 'প্র্যাক্টিক্যাল স্কিল আর গাইডলাইনে শুরু হোক',
  h2: 'আপনার পরবর্তী ধাপ',
  hp: 'থিওরির বদলে বাস্তব কাজ শেখান। রেকর্ডেড কোর্স, মাস্টারক্লাস, eBook আর বিজনেস রিসোর্স এক জায়গায়।',
  fn: 'সিমান্ত রহমান, প্রতিষ্ঠাতা ও প্রধান প্রশিক্ষক',
  fm: 'আমরা বিশ্বাস করি সঠিক গাইডলাইন আর ধাপে ধাপে প্র্যাক্টিক্যাল কাজের মাধ্যমে যে কেউ নিজের ডিজিটাল বিজনেস বা ক্যারিয়ার গড়তে পারেন। প্রতিটি কোর্স এবং eBook আমাদের বাস্তব অভিজ্ঞতা থেকে তৈরি।',
  ph: '+880 1700-000000',
  em: 'hello@learnbizacademy.com',
  ad: 'বনানী, ঢাকা-১২১৩, বাংলাদেশ',
  howto: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
  comm: 'https://www.facebook.com',
  cur: '৳',
  fee: 2.5,
  color: '#ff3b00',
  seo: 'LearnBiz Academy — প্রিমিয়াম অনলাইন কোর্স ও ডিজিটাল রিসোর্স',
  payinfo:
    'অনলাইন পেমেন্ট (bKash, Nagad, Rocket, Card) ব্যবহার করলে তাৎক্ষণিক অ্যাক্সেস পাবেন।\nম্যানুয়াল পেমেন্টের জন্য: 01700-000000 (bKash / Nagad Personal) নম্বরে Send Money করে Transaction ID জমা দিন।',
  fb: 'https://facebook.com',
  ig: 'https://instagram.com',
  yt: 'https://youtube.com',
  tt: '',
  himg: HERO_MENTOR_IMG,
  fimg: FOUNDER_PORTRAIT_IMG,
  logo: BRAND_LOGO_IMG,
  faq: [
    {
      q: 'কোর্স কেনার পর কীভাবে অ্যাক্সেস পাব?',
      a: 'অনলাইন পেমেন্ট গেটওয়েতে পেমেন্ট সফল হওয়ার সাথে সাথেই আপনার স্টুডেন্ট ড্যাশবোর্ডে কোর্সটি আনলক হয়ে যাবে।',
    },
    {
      q: 'কোর্সের ভ্যালিডিটি কতদিন?',
      a: 'আমাদের সকল রেকর্ডেড কোর্স এবং ডিজিটাল রিসোর্সে লাইফটাইম অ্যাক্সেস এবং ফ্রি আপডেট সুবিধা রয়েছে।',
    },
    {
      q: 'কোন কোন পেমেন্ট মাধ্যম ব্যবহার করা যাবে?',
      a: 'bKash, Nagad, Rocket, Visa এবং Mastercard এর মাধ্যমে নিরাপদে পেমেন্ট করতে পারবেন।',
    },
    {
      q: 'eBook এবং Shop প্রোডাক্ট কীভাবে পড়ব বা ডাউনলোড করব?',
      a: 'কেনার পর স্টুডেন্ট ড্যাশবোর্ডের "eBook" বা "Shop" সেকশন থেকে অনলাইনে পড়তে পারবেন এবং ডাউনলোড অনুমোদিত প্রোডাক্ট সরাসরি ডাউনলোড করতে পারবেন।',
    },
    {
      q: 'কোর্স চলাকালীন সাপোর্ট পাব কি?',
      a: 'হ্যাঁ, প্রতিটি কোর্সের সাথে ডেডিকেটেড কমিউনিটি গ্রুপ এবং হেল্পলাইন সাপোর্ট যুক্ত রয়েছে।',
    },
  ],
  ann: {
    on: true,
    text: 'সীমিত সময়ের অফার: সকল কোর্সে ৪০% পর্যন্ত ছাড় — কুপন কোড: LEARNBIZ20',
    link: '/courses',
  },
};

export const DEFAULT_PRODUCTS: Product[] = [
  {
    id: '1',
    type: 'course',
    title: 'ই-কমার্স স্টার্টার কোর্স',
    desc: 'প্রোডাক্ট রিসার্চ থেকে শুরু করে স্টোর সেটআপ, সাপ্লায়ার সোর্সিং এবং প্রথম ১০০ অর্ডার পর্যন্ত ধাপে ধাপে রেকর্ডেড প্র্যাক্টিক্যাল কোর্স।',
    price: 1999,
    oldPrice: 3499,
    badges: 'FULL COURSE, RECORDED',
    who: 'সিমান্ত রহমান',
    bio: '৮+ বছরের ই-কমার্স ও ডিজিটাল প্রোডাক্ট বিল্ডিং অভিজ্ঞতা। বাংলাদেশে ৫,০০০+ উদ্যোক্তাকে অনলাইন বিজনেস শুরু করতে সহায়তা করেছেন।',
    level: 'বিগিনার থেকে ইন্টারমিডিয়েট',
    size: '১২+ ঘণ্টা ভিডিও',
    lang: 'বাংলা',
    img: '/src/assets/images/course_ecommerce_1796298056107.jpg',
    outcomes: [
      'লাভজনক প্রোডাক্ট রিসার্চের প্রমাণিত ফ্রেমওয়ার্ক',
      'বিশ্বস্ত হোলসেল সাপ্লায়ার যাচাই ও নেগোসিয়েশন',
      'হাই-কনভার্টিং ল্যান্ডিং পেজ ও স্টোর সেটআপ',
      'প্রথম ফেসবুক অ্যাড ক্যাম্পেইন ও ডেলিভারি অটোমেশন',
    ],
    modules: [
      {
        title: 'মডিউল ১: ই-কমার্স ভিত্তি ও প্রোডাক্ট রিসার্চ',
        badge: 'BASIC TO ADVANCED',
        lessons: [
          {
            id: '1-m1-l1',
            title: 'কোর্স রোডম্যাপ ও মার্কেট মাইন্ডসেট',
            duration: 18,
            preview: true,
            summary: 'বাংলাদেশের ই-কমার্স ইকোসিস্টেম এবং কিভাবে শূন্য থেকে শুরু করবেন তার সম্পূর্ণ রোডম্যাপ।',
          },
          {
            id: '1-m1-l2',
            title: 'উইনিং প্রোডাক্ট খোঁজার ৫টি মেথড',
            duration: 25,
            preview: false,
            summary: 'ডাটা ও মার্কেট ডিমান্ড দেখে প্রোডাক্ট বাছাই করার প্র্যাক্টিক্যাল ডেমো।',
          },
          {
            id: '1-m1-l3',
            title: 'কম্পিটিটর অ্যানালাইসিস ও প্রাইসিং স্ট্র্যাটেজি',
            duration: 22,
            preview: false,
            summary: 'প্রফিট মার্জিন ঠিক রেখে সঠিক প্রাইসিং নির্ধারণের হিসাব।',
          },
        ],
      },
      {
        title: 'মডিউল ২: স্টোর সেটআপ, পেমেন্ট ও প্রথম অর্ডার',
        badge: 'MOST POWERFUL',
        lessons: [
          {
            id: '1-m2-l1',
            title: 'প্রফেশনাল স্টোর ও ল্যান্ডিং পেজ তৈরি',
            duration: 32,
            preview: false,
            summary: 'মোবাইল-ফার্স্ট অর্ডার ফর্ম এবং হাই-কনভার্টিং পেজ স্ট্রাকচার।',
          },
          {
            id: '1-m2-l2',
            title: 'পেমেন্ট গেটওয়ে ও কুরিয়ার ইন্টিগ্রেশন',
            duration: 24,
            preview: false,
            summary: 'bKash, Nagad, SSLCommerz এবং কুরিয়ার ডেলিভারি অটোমেশন সেটআপ।',
          },
        ],
      },
    ],
    faq: [
      {
        q: 'কোনো পূর্ব অভিজ্ঞতা ছাড়া এই কোর্স করা যাবে?',
        a: 'হ্যাঁ, কোর্সটি একদম শূন্য থেকে ধাপে ধাপে সাজানো হয়েছে।',
      },
      {
        q: 'প্র্যাকটিস করার জন্য কী কী লাগবে?',
        a: 'একটি স্মার্টফোন বা ল্যাপটপ এবং ইন্টারনেট সংযোগ থাকলেই চলবে।',
      },
    ],
    sections: { cur: true, faq: true, author: true, fb: true, rel: true, help: true, how: true, comm: true, pay: true },
    offerEnd: Date.now() + 4 * 86400 * 1000,
    published: true,
    baseEnrolled: 142,
  },
  {
    id: '2',
    type: 'course',
    title: 'ডিজিটাল মার্কেটিং ও অ্যাডস মাস্টারি',
    desc: 'কনটেন্ট ফানেল, মেটা অ্যাডস টার্গেটিং, পিক্সেল ট্র্যাকিং ও কনভার্শন অ্যানালিটিক্সের পূর্ণাঙ্গ গাইডলাইন।',
    price: 2499,
    oldPrice: 3999,
    badges: 'FULL COURSE, RECORDED',
    who: 'সিমান্ত রহমান',
    bio: 'মেটা সার্টিফাইড স্ট্র্যাটেজিস্ট ও পারফরম্যান্স মার্কেটার। ৫০+ ব্র্যান্ডের সাথে কাজ করার অভিজ্ঞতা।',
    level: 'সব লেভেল',
    size: '১০+ ঘণ্টা ভিডিও',
    lang: 'বাংলা',
    img: '/src/assets/images/course_marketing_1796298056942.jpg',
    outcomes: [
      'কাস্টমার জার্নি ও মার্কেটিং ফানেল ডিজাইন',
      'Facebook & Instagram Ads অডিয়েন্স টার্গেটিং',
      'কনভার্শন API এবং ROAS অপ্টিমাইজেশন',
    ],
    modules: [
      {
        title: 'মডিউল ১: মার্কেটিং ফানেল ও অডিয়েন্স রিসার্চ',
        badge: 'FOUNDATION',
        lessons: [
          {
            id: '2-m1-l1',
            title: 'আধুনিক ডিজিটাল মার্কেটিং ফানেল',
            duration: 20,
            preview: true,
            summary: 'কোল্ড অডিয়েন্স থেকে পেইড কাস্টমারে রূপান্তরের ধাপগুলো।',
          },
          {
            id: '2-m1-l2',
            title: 'বায়ার পার্সোনা ও অফার ক্রিয়েশন',
            duration: 26,
            preview: false,
          },
        ],
      },
      {
        title: 'মডিউল ২: অ্যাডস ম্যানেজার ও স্কেলিং',
        badge: 'HIGH ROAS',
        lessons: [
          {
            id: '2-m2-l1',
            title: 'অ্যাড অ্যাকাউন্ট সেটআপ ও পিক্সেল',
            duration: 28,
            preview: false,
          },
          {
            id: '2-m2-l2',
            title: 'বাজেট স্কেলিং ও রেজাল্ট অ্যানালাইসিস',
            duration: 30,
            preview: false,
          },
        ],
      },
    ],
    faq: [
      {
        q: 'এখানে কি মেটা অ্যাডসের আপডেটেড ড্যাশবোর্ড দেখানো হয়েছে?',
        a: 'হ্যাঁ, ২০২৬ সালের সর্বশেষ অ্যাডস ম্যানেজার ইন্টারফেস অনুযায়ী লেসনগুলো তৈরি।',
      },
    ],
    sections: { cur: true, faq: true, author: true, fb: true, rel: true, help: true, how: true, comm: true, pay: true },
    offerEnd: null,
    published: true,
    baseEnrolled: 98,
  },
  {
    id: '3',
    type: 'master',
    title: 'ব্র্যান্ড স্কেলিং মাস্টারক্লাস',
    desc: 'লাইভ কেস স্টাডি রেকর্ডিং, রিয়েল প্রজেক্ট অডিট এবং সরাসরি প্রশ্নোত্তর সেশনের এক্সক্লুসিভ আর্কাইভ।',
    price: 2999,
    oldPrice: 4500,
    badges: 'MASTERCLASS, LIVE RECORDED',
    who: 'তানভীর আহমেদ',
    bio: 'সিনিয়র গ্রোথ কনসালট্যান্ট ও ব্র্যান্ড আর্কিটেক্ট।',
    level: 'ইন্টারমিডিয়েট',
    size: '৬ ঘণ্টা লাইভ সেশন',
    lang: 'বাংলা',
    img: '/src/assets/images/course_masterclass_1796298056657.jpg',
    outcomes: [
      'রিয়েল ব্র্যান্ডের লাইভ কেস স্টাডি বিশ্লেষণ',
      'টিম বিল্ডিং এবং অপারেশন স্কেলিং',
      'কাস্টমার রিটেনশন ও রিপিট সেলস অটোমেশন',
    ],
    modules: [
      {
        title: 'সেশন ১: গ্রোথ স্ট্র্যাটেজি ও কেস ডিকন্সট্রাকশন',
        badge: 'CASE STUDY',
        lessons: [
          {
            id: '3-m1-l1',
            title: 'সফল ব্র্যান্ড গ্রোথ কেস আলোচনা',
            duration: 45,
            preview: true,
            summary: 'মাসে ৫ লক্ষ থেকে ৫০ লক্ষ টাকায় স্কেল করার আসল স্ট্র্যাটেজি।',
          },
          {
            id: '3-m1-l2',
            title: 'রিটেনশন মার্কেটিং ও অটোমেশন',
            duration: 35,
            preview: false,
          },
        ],
      },
      {
        title: 'সেশন ২: লাইভ Q&A এবং প্রজেক্ট অডিট',
        lessons: [
          {
            id: '3-m2-l1',
            title: 'স্টুডেন্ট বিজনেস অডিট ও প্রশ্নোত্তর',
            duration: 50,
            preview: false,
          },
        ],
      },
    ],
    faq: [],
    sections: { cur: true, faq: true, author: true, fb: true, rel: true, help: true, how: true, comm: true, pay: true },
    offerEnd: null,
    published: true,
    baseEnrolled: 64,
  },
  {
    id: '4',
    type: 'ebook',
    title: '৬০ দিনের অ্যাকশন ওয়ার্কবুক',
    desc: 'প্রতিদিনের কাজের চেকলিস্ট, গোল ট্র্যাকার এবং মার্কেটিং অ্যাকশন প্ল্যানসহ প্র্যাক্টিক্যাল PDF গাইড।',
    price: 499,
    oldPrice: 999,
    badges: 'PDF DOWNLOAD',
    who: 'সিমান্ত রহমান',
    bio: 'LearnBiz Academy এডিটোরিয়াল টিম।',
    level: 'সব লেভেল',
    size: '১৪৮ পৃষ্ঠা PDF',
    lang: 'বাংলা',
    img: '/src/assets/images/ebook_workbook_1796298056251.jpg',
    fileName: '60-Day-Action-Workbook.pdf',
    outcomes: [
      '৬০ দিনের দৈনিক অ্যাকশন রুটিন',
      'প্রোডাক্ট ও অ্যাডস লঞ্চ চেকলিস্ট',
      'বাজেট এবং প্রফিট ট্র্যাকিং শিট',
    ],
    modules: [],
    faq: [
      {
        q: 'মোবাইলে পড়া যাবে কি?',
        a: 'অবশ্যই, হাই-রেজোলিউশন মোবাইল-ফ্রেন্ডলি PDF ফরম্যাটে দেওয়া হয়েছে।',
      },
    ],
    sections: { cur: false, faq: true, author: true, fb: true, rel: true, help: true, how: true, comm: true, pay: true },
    offerEnd: null,
    published: true,
    baseEnrolled: 215,
  },
  {
    id: '5',
    type: 'ebook',
    title: 'সাপ্লায়ার চেকলিস্ট ও সোর্সিং গাইড',
    desc: 'লোকাল ও ইন্টারন্যাশনাল সাপ্লায়ার যাচাই, স্যাম্পল অর্ডার এবং কস্টিং হিসাবের সম্পূর্ণ হ্যান্ডবুক।',
    price: 299,
    oldPrice: null,
    badges: 'PDF DOWNLOAD',
    who: 'সিমান্ত রহমান',
    bio: 'সোর্সিং ও সাপ্লাই চেইন স্পেশালিস্ট।',
    level: 'শুরুর জন্য',
    size: '৭২ পৃষ্ঠা PDF',
    lang: 'বাংলা',
    img: makeSvgCover(5, 'Supplier Guide'),
    fileName: 'Supplier-Checklist-Guide.pdf',
    outcomes: [
      'সাপ্লায়ার যাচাইয়ের ১০টি গোল্ডেন রুল',
      'নেগোসিয়েশন ইমেইল ও মেসেজ স্ক্রিপ্ট',
      'ইমপোর্ট ও ল্যান্ডেড কস্ট ক্যালকুলেশন',
    ],
    modules: [],
    faq: [],
    sections: { cur: false, faq: true, author: true, fb: true, rel: true, help: true, how: true, comm: true, pay: true },
    offerEnd: null,
    published: true,
    baseEnrolled: 118,
  },
  {
    id: '6',
    type: 'template',
    title: 'বিজনেস প্ল্যান ও ফিন্যান্সিয়াল টেমপ্লেট',
    desc: 'স্টার্টআপ বাজেট, ROI ক্যালকুলেটর এবং ইনভেস্টর পিচ ডেকের সম্পূর্ণ এডিটযোগ্য টেমপ্লেট বান্ডেল।',
    price: 349,
    oldPrice: 699,
    badges: 'ZIP BUNDLE, EDITABLE',
    who: 'LearnBiz টিম',
    bio: 'বিজনেস অপারেশনস ও ফিন্যান্স রিসার্চ টিম।',
    level: 'সব লেভেল',
    size: '১৫টি টেমপ্লেট (ZIP)',
    lang: 'বাংলা ও ইংরেজি',
    img: makeSvgCover(6, 'Business Templates'),
    fileName: 'Business-Plan-Templates-Bundle.zip',
    outcomes: [
      'এডিটযোগ্য ফিন্যান্সিয়াল প্রোজেকশন শিট',
      'ক্যাশ-ফ্লো ও ইউনিট ইকোনমিক্স ক্যালকুলেটর',
      'রেডি-টু-ইউজ ব্র্যান্ড ও মার্কেটিং প্ল্যান ডক',
    ],
    modules: [],
    faq: [],
    sections: { cur: false, faq: true, author: true, fb: true, rel: true, help: true, how: true, comm: true, pay: true },
    offerEnd: null,
    published: true,
    baseEnrolled: 89,
  },
];

export const DEFAULT_REVIEWS: Review[] = [
  {
    id: 'rev_seed_1',
    itemId: '1',
    userId: 'seed_u1',
    name: 'রাফিউজ্জামান রাকিব',
    role: 'ই-কমার্স উদ্যোক্তা',
    rating: 5,
    text: 'প্রোডাক্ট রিসার্চ আর ল্যান্ডিং পেজের মডিউলগুলো দেখে একদম প্র্যাক্টিক্যালি কাজ শুরু করতে পেরেছি। প্রথম মাসেই ভালো রেসপন্স পেয়েছি।',
    status: 'approved',
    verified: true,
    createdAtMs: Date.now() - 86400000 * 6,
  },
  {
    id: 'rev_seed_2',
    itemId: '4',
    userId: 'seed_u2',
    name: 'নুসরাত জাহান মিম',
    role: 'অনলাইন বুটিক ওনার',
    rating: 5,
    text: '৬০ দিনের ওয়ার্কবুকটা প্রতিদিনের কাজের জন্য অসাধারণ। কোন দিনের পর কোন কাজ করব সব পরিষ্কারভাবে সাজানো আছে।',
    status: 'approved',
    verified: true,
    createdAtMs: Date.now() - 86400000 * 4,
  },
  {
    id: 'rev_seed_3',
    itemId: '2',
    userId: 'seed_u3',
    name: 'আরিফুল ইসলাম',
    role: 'ফ্রিল্যান্স মার্কেটার',
    rating: 5,
    text: 'মেটা অ্যাডস ও কনভার্শন ট্র্যাকিং অংশটা এত সহজভাবে বুঝানো হয়েছে যে ক্লায়েন্ট প্রজেক্টেও সরাসরি কাজে লাগাতে পারছি।',
    status: 'approved',
    verified: true,
    createdAtMs: Date.now() - 86400000 * 2,
  },
  {
    id: 'rev_seed_4',
    itemId: '3',
    userId: 'seed_u4',
    name: 'তাহমিদ হাসান',
    role: 'এসএমই ফাউন্ডার',
    rating: 5,
    text: 'মাস্টারক্লাসের লাইভ কেস স্টাডি এবং ড্যাশবোর্ডের প্লেয়ার এক্সপেরিয়েন্স খুবই স্মুথ। মোবাইল থেকেও সহজে দেখা যায়।',
    status: 'approved',
    verified: false,
    createdAtMs: Date.now() - 86400000,
  },
];

export const DEFAULT_AI_CONFIG: AiConfig = {
  enabled: true,
  botName: 'LearnBiz AI Assistant',
  welcomeMsg:
    'আসসালামু আলাইকুম! আমি LearnBiz Academy-এর AI সহকারী। আমাদের চলমান কোর্স, eBook, PDF গাইড বা পেমেন্ট সম্পর্কে যেকোনো প্রশ্ন করতে পারেন।',
  systemRules:
    'সবসময় বিনয়ী ও সহজ বাংলায় উত্তর দাও। ব্যবহারকারী ইংরেজিতে লিখলে ইংরেজিতে উত্তর দাও। ফ্রি কোর্স বা eBook-এর দাম সবসময় "Free" বলে উল্লেখ করো।',
  suggestedPrompts: [
    'কোন কোন কোর্স এখন পাওয়া যাচ্ছে?',
    'ফ্রি কোন eBook বা PDF গাইড আছে?',
    'কোর্স কেনার পর কীভাবে অ্যাক্সেস পাব?',
  ],
};
