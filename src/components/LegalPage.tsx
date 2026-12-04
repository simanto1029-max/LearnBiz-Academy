import React from 'react';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';

export type LegalPageKey = 'privacy' | 'terms' | 'refund';

const LEGAL_PAGES: Record<
  LegalPageKey,
  {
    eyebrow: string;
    title: string;
    updated: string;
    sections: { heading: string; body: string }[];
  }
> = {
  privacy: {
    eyebrow: 'Legal & Privacy',
    title: 'Privacy Policy',
    updated: 'সর্বশেষ আপডেট: ২০২৬',
    sections: [
      {
        heading: 'তথ্য সংগ্রহ ও ব্যবহার',
        body: 'আপনার নাম, ইমেইল, ফোন নম্বর এবং এনরোলমেন্ট সংক্রান্ত তথ্য শুধুমাত্র কোর্স অ্যাক্সেস প্রদান, অর্ডার যাচাই ও স্টুডেন্ট সাপোর্টের জন্য সংরক্ষণ করা হয়।',
      },
      {
        heading: 'পেমেন্ট নিরাপত্তা',
        body: 'পেমেন্ট গেটওয়ে (bKash, Nagad, Rocket, SSLCommerz) সম্পূর্ণ এনক্রিপ্টেড এবং আপনার কার্ড নম্বর বা পিন আমাদের সার্ভারে সংরক্ষণ করা হয় না।',
      },
      {
        heading: 'তথ্যের সুরক্ষা',
        body: 'আপনার ব্যক্তিগত তথ্য কোনো তৃতীয় পক্ষের কাছে বিক্রি বা মার্কেটিংয়ের উদ্দেশ্যে শেয়ার করা হয় না। প্রোফাইল সেটিংস থেকে যেকোনো সময় আপনার তথ্য আপডেট করতে পারবেন।',
      },
    ],
  },
  terms: {
    eyebrow: 'Terms & Conditions',
    title: 'Terms of Service',
    updated: 'সর্বশেষ আপডেট: ২০২৬',
    sections: [
      {
        heading: 'ব্যবহারের লাইসেন্স',
        body: 'সব কোর্স ভিডিও, eBook এবং ডিজিটাল টেমপ্লেট শুধুমাত্র আপনার ব্যক্তিগত শেখা ও নিজের ব্যবসায় ব্যবহারের জন্য লাইসেন্সকৃত।',
      },
      {
        heading: 'কনটেন্ট সুরক্ষা নীতি',
        body: 'কোর্স ভিডিও বা ডিজিটাল রিসোর্স পুনরায় বিক্রি, শেয়ার বা পাবলিক প্ল্যাটফর্মে আপলোড করা সম্পূর্ণ নিষিদ্ধ এবং এতে অ্যাকাউন্ট স্থায়ীভাবে স্থগিত হতে পারে।',
      },
      {
        heading: 'অ্যাকাউন্টের দায়িত্ব',
        body: 'আপনার অ্যাকাউন্টের লগইন তথ্য গোপন রাখা আপনার দায়িত্ব। এক অ্যাকাউন্ট একাধিক ব্যক্তির মধ্যে শেয়ার করা অনুমোদিত নয়।',
      },
    ],
  },
  refund: {
    eyebrow: 'Refund Policy',
    title: 'Refund Policy',
    updated: 'সর্বশেষ আপডেট: ২০২৬',
    sections: [
      {
        heading: 'টেকনিক্যাল সমস্যায় রিফান্ড',
        body: 'কোনো টেকনিক্যাল সমস্যার কারণে পেমেন্টের পর কোর্স বা ফাইল অ্যাক্সেস না পেলে ৪৮ ঘণ্টার মধ্যে অফিশিয়াল হেল্পলাইনে যোগাযোগ করলে সম্পূর্ণ রিফান্ড বা দ্রুত সমাধান দেওয়া হবে।',
      },
      {
        heading: 'ডিজিটাল প্রোডাক্ট নীতি',
        body: 'ডিজিটাল প্রোডাক্ট, টেমপ্লেট ও ডাউনলোডেবল eBook আনলক হয়ে যাওয়ার পর সাধারণত রিফান্ড প্রযোজ্য নয়।',
      },
      {
        heading: 'রিফান্ড প্রসেসিং সময়',
        body: 'অনুমোদিত রিফান্ড অনুরোধ ৩-৫ কার্যদিবসের মধ্যে মূল পেমেন্ট মাধ্যমে ফেরত পাঠানো হয়।',
      },
    ],
  },
};

export const LegalPage: React.FC<{ pageKey: LegalPageKey }> = ({ pageKey }) => {
  const { navigate, site } = useApp();
  const data = LEGAL_PAGES[pageKey];
  const brandName = site.sn || 'LearnBiz Academy';

  return (
    <div className="max-w-[920px] mx-auto px-4 md:px-7 py-10 sm:py-14 space-y-6">
      <button
        type="button"
        onClick={() => navigate('/')}
        className="lb-press inline-flex items-center gap-2 text-sm font-semibold text-[var(--mute)] hover:text-[var(--ink)] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>হোমপেজে ফিরুন</span>
      </button>

      <div className="bg-[var(--card)] border border-[var(--line)] rounded-3xl p-6 sm:p-10 space-y-6">
        <div className="space-y-2 border-b border-[var(--line)] pb-5">
          <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[var(--red)]">
            <ShieldCheck className="w-4 h-4" />
            <span>
              {brandName} · {data.eyebrow}
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-4xl font-extrabold text-[var(--ink)]">{data.title}</h1>
          <p className="text-xs text-[var(--mute)]">{data.updated}</p>
        </div>

        <div className="space-y-6">
          {data.sections.map((sec, idx) => (
            <section key={idx} className="space-y-2">
              <h2 className="text-lg font-bold text-[var(--ink)]">
                {idx + 1}. {sec.heading}
              </h2>
              <p className="text-sm sm:text-base text-[var(--mute)] leading-relaxed">{sec.body}</p>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
};
