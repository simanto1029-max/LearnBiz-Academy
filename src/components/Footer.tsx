import React, { useEffect, useRef, useState } from 'react';
import { Headphones, Mail, MessageCircle, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

type LegalKey = 'privacy' | 'terms' | 'refund';

const LEGAL_COPY: Record<LegalKey, { title: string; body: string[] }> = {
  privacy: {
    title: 'Privacy Policy',
    body: [
      'আপনার নাম, ইমেইল এবং এনরোলমেন্ট সংক্রান্ত তথ্য শুধুমাত্র কোর্স অ্যাক্সেস, অর্ডার যাচাই ও স্টুডেন্ট সাপোর্ট প্রদানের জন্য সংরক্ষণ করা হয়।',
      'পেমেন্ট গেটওয়ে (bKash, Nagad, Rocket, SSLCommerz) সম্পূর্ণ এনক্রিপ্টেড এবং আপনার কার্ড বা পিন নম্বর আমাদের সার্ভারে সংরক্ষণ করা হয় না।',
    ],
  },
  terms: {
    title: 'Terms of Service',
    body: [
      'সব কোর্স ভিডিও, eBook এবং ডিজিটাল টেমপ্লেট শুধুমাত্র ব্যক্তিগত শেখা ও নিজের ব্যবসায় ব্যবহারের জন্য লাইসেন্সকৃত।',
      'কোর্স কনটেন্ট পুনরায় বিক্রি, শেয়ার বা পাবলিক প্ল্যাটফর্মে আপলোড করা সম্পূর্ণ নিষিদ্ধ এবং এতে অ্যাকাউন্ট স্থগিত হতে পারে।',
    ],
  },
  refund: {
    title: 'Refund Policy',
    body: [
      'কোনো টেকনিক্যাল সমস্যার কারণে কোর্স বা ফাইল অ্যাক্সেস না পেলে ৪৮ ঘণ্টার মধ্যে হেল্পলাইনে যোগাযোগ করলে সম্পূর্ণ রিফান্ড বা সমাধান দেওয়া হবে।',
      'ডিজিটাল প্রোডাক্ট ও ডাউনলোডেবল eBook আনলক হয়ে যাওয়ার পর সাধারণত রিফান্ড প্রযোজ্য নয়।',
    ],
  },
};

export const Footer: React.FC = () => {
  const { route, site, navigate, isAdmin } = useApp();
  const rootRef = useRef<HTMLElement | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(false);
  const [legalModal, setLegalModal] = useState<LegalKey | null>(null);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    if ('IntersectionObserver' in window) {
      const obs = new IntersectionObserver(
        (entries) => {
          if (entries[0]?.isIntersecting) {
            setInView(true);
            obs.disconnect();
          }
        },
        { threshold: 0.15 }
      );
      obs.observe(el);
      return () => obs.disconnect();
    }
    setInView(true);
  }, [route.name]);

  if (route.name === 'admin') return null;

  const brandName = site.sn || 'LearnBiz';
  const wordmark = `${brandName} Academy`;

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = boxRef.current;
    if (!box) return;
    const rect = box.getBoundingClientRect();
    box.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    box.style.setProperty('--my', `${e.clientY - rect.top}px`);
  };

  const whatsappDigits = (site.ph || '01700000000').replace(/[^0-9]/g, '');
  const waHref = whatsappDigits.startsWith('88')
    ? `https://wa.me/${whatsappDigits}`
    : `https://wa.me/88${whatsappDigits}`;

  return (
    <>
      <footer
        id="contact"
        ref={rootRef}
        className={`relative overflow-hidden isolate bg-[var(--card)] pt-12 md:pt-16 px-4 sm:px-7 md:px-10 pb-6 mt-12 border-t border-[var(--line)] ${
          inView ? 'lb-footer-in' : ''
        }`}
      >
        {/* Subtle vertical beams */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-[60%] -z-30 pointer-events-none opacity-80"
          style={{
            background:
              'repeating-linear-gradient(90deg, rgba(255,59,0,0.045) 0 clamp(60px,8vw,130px), transparent 0 clamp(72px,9.4vw,152px))',
            WebkitMaskImage: 'linear-gradient(180deg, #000, transparent)',
            maskImage: 'linear-gradient(180deg, #000, transparent)',
          }}
        />

        {/* Ambient drifting glow */}
        <div
          aria-hidden="true"
          className="lb-footer-glow absolute inset-x-0 top-0 h-[70%] -z-20 pointer-events-none"
          style={{
            background:
              'linear-gradient(90deg, rgba(255,59,0,0.14), rgba(255,106,43,0.06) 45%, transparent 72%)',
            WebkitMaskImage: 'linear-gradient(180deg, transparent, #000 65%, transparent)',
            maskImage: 'linear-gradient(180deg, transparent, #000 65%, transparent)',
          }}
        />

        {/* Soft bottom radial aura */}
        <div
          aria-hidden="true"
          className="absolute left-1/2 -bottom-56 w-[min(1000px,130vw)] aspect-[1.5] -translate-x-1/2 pointer-events-none -z-10"
          style={{
            background: 'radial-gradient(closest-side, rgba(255,59,0,0.11), transparent)',
          }}
        />

        <div className="max-w-[1260px] mx-auto">
          {/* Frosted Glass Container */}
          <div
            ref={boxRef}
            onPointerMove={handlePointerMove}
            className="relative rounded-[28px] md:rounded-[34px] bg-[var(--bg)]/85 dark:bg-[var(--bg)]/90 border border-[var(--red)]/15 shadow-[0_40px_90px_-56px_rgba(255,59,0,0.42)] backdrop-blur-md px-5 sm:px-9 md:px-12 pt-7 sm:pt-10 md:pt-12 pb-0 overflow-hidden"
          >
            {/* Interactive cursor spotlight */}
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  'radial-gradient(380px circle at var(--mx, 70%) var(--my, 0%), rgba(255,59,0,0.09), transparent 70%)',
              }}
            />

            <div className="relative grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-[1.3fr_0.6fr_0.6fr_0.6fr_1.15fr] gap-6 sm:gap-7 lg:gap-9 items-start">
              {/* Brand & Socials */}
              <div className="col-span-2 sm:col-span-3 lg:col-span-1 space-y-5">
                <p className="font-display text-lg sm:text-2xl font-extrabold tracking-tight leading-snug text-[var(--ink)] max-w-[300px]">
                  প্র্যাক্টিক্যাল স্কিল আর গাইডলাইনে শুরু হোক আপনার সফল যাত্রা।
                </p>

                <div>
                  <div className="text-[11px] font-extrabold tracking-[0.12em] uppercase text-[var(--mute)]">
                    Follow Us
                  </div>
                  <div className="flex items-center gap-2.5 mt-3">
                    <a
                      href={/^https?:\/\//.test(site.fb || '') ? site.fb : 'https://facebook.com'}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Facebook"
                      className="w-11 h-11 rounded-full bg-[#1877f2] text-white grid place-items-center shadow-[0_12px_22px_-10px_rgba(24,119,242,0.55)] hover:-translate-y-1 transition-transform"
                    >
                      <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current" aria-hidden="true">
                        <path d="M13.5 21v-7.6h2.6l.4-3h-3V8.5c0-.9.3-1.5 1.5-1.5h1.6V4.3c-.3 0-1.2-.1-2.3-.1-2.3 0-3.8 1.4-3.8 3.9v2.3H8v3h2.5V21h3z" />
                      </svg>
                    </a>

                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="WhatsApp"
                      className="w-11 h-11 rounded-full bg-[#25d366] text-white grid place-items-center shadow-[0_12px_22px_-10px_rgba(37,211,102,0.55)] hover:-translate-y-1 transition-transform"
                    >
                      <MessageCircle className="w-5 h-5" />
                    </a>

                    <a
                      href={`mailto:${site.em || 'hello@learnbizacademy.com'}`}
                      aria-label="Email"
                      className="w-11 h-11 rounded-full bg-[#38a8f5] text-white grid place-items-center shadow-[0_12px_22px_-10px_rgba(56,168,245,0.55)] hover:-translate-y-1 transition-transform"
                    >
                      <Mail className="w-5 h-5" />
                    </a>
                  </div>
                </div>
              </div>

              {/* Column 1: Product */}
              <nav aria-label="Product" className="space-y-3 sm:space-y-4">
                <h4 className="text-[11px] font-extrabold tracking-[0.12em] uppercase text-[var(--mute)]">
                  Programs
                </h4>
                <ul className="space-y-2.5 sm:space-y-3 text-sm font-semibold text-[var(--ink)]">
                  {[
                    { label: 'Courses', href: '#courses' },
                    { label: 'eBooks', href: '#ebooks' },
                    { label: 'Digital Shop', href: '#shop' },
                  ].map((link) => (
                    <li key={link.label}>
                      <a
                        href={link.href}
                        onClick={(e) => {
                          e.preventDefault();
                          navigate(link.href);
                        }}
                        className="group relative inline-block hover:text-[var(--red)] hover:translate-x-1 transition-all"
                      >
                        <span>{link.label}</span>
                        <span className="absolute left-0 right-0 -bottom-0.5 h-0.5 rounded-full bg-gradient-to-r from-[var(--red)] to-[#ff5c1a] scale-x-0 group-hover:scale-x-100 origin-left transition-transform duration-300" />
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>

              {/* Column 2: Company */}
              <nav aria-label="Company" className="space-y-3 sm:space-y-4">
                <h4 className="text-[11px] font-extrabold tracking-[0.12em] uppercase text-[var(--mute)]">
                  Academy
                </h4>
                <ul className="space-y-2.5 sm:space-y-3 text-sm font-semibold text-[var(--ink)]">
                  {[
                    { label: 'Dashboard', href: '#dashboard' },
                    { label: 'Reviews', href: '#reviews' },
                    { label: 'FAQ', href: '#faq' },
                    { label: 'Contact', href: '#contact' },
                  ].map((link) => (
                    <li key={link.label}>
                      <a
                        href={link.href}
                        onClick={(e) => {
                          e.preventDefault();
                          if (link.href === '#faq') {
                            if (route.name !== 'home') {
                              navigate('#home');
                              setTimeout(() => document.getElementById('faq')?.scrollIntoView({ behavior: 'smooth' }), 90);
                            } else {
                              document.getElementById('faq')?.scrollIntoView({ behavior: 'smooth' });
                            }
                          } else {
                            navigate(link.href);
                          }
                        }}
                        className="group relative inline-block hover:text-[var(--red)] hover:translate-x-1 transition-all"
                      >
                        <span>{link.label}</span>
                        <span className="absolute left-0 right-0 -bottom-0.5 h-0.5 rounded-full bg-gradient-to-r from-[var(--red)] to-[#ff5c1a] scale-x-0 group-hover:scale-x-100 origin-left transition-transform duration-300" />
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>

              {/* Column 3: Legal */}
              <nav aria-label="Legal" className="col-span-2 sm:col-span-1 space-y-3 sm:space-y-4">
                <h4 className="text-[11px] font-extrabold tracking-[0.12em] uppercase text-[var(--mute)]">
                  Legal
                </h4>
                <ul className="flex flex-wrap sm:block gap-x-5 gap-y-2 sm:space-y-3 text-sm font-semibold text-[var(--ink)]">
                  {(
                    [
                      ['privacy', 'Privacy policy'],
                      ['terms', 'Terms of service'],
                      ['refund', 'Refund policy'],
                    ] as const
                  ).map(([key, label]) => (
                    <li key={key}>
                      <button
                        type="button"
                        onClick={() => setLegalModal(key)}
                        className="group relative inline-block text-left hover:text-[var(--red)] hover:translate-x-1 transition-all cursor-pointer"
                      >
                        <span>{label}</span>
                        <span className="absolute left-0 right-0 -bottom-0.5 h-0.5 rounded-full bg-gradient-to-r from-[var(--red)] to-[#ff5c1a] scale-x-0 group-hover:scale-x-100 origin-left transition-transform duration-300" />
                      </button>
                    </li>
                  ))}
                  {isAdmin && (
                    <li>
                      <a
                        href="#admin"
                        onClick={(e) => {
                          e.preventDefault();
                          navigate('#admin');
                        }}
                        className="group relative inline-block text-[var(--red)] hover:translate-x-1 transition-all"
                      >
                        <span>Admin Panel</span>
                      </a>
                    </li>
                  )}
                </ul>
              </nav>

              {/* Column 4: Official Support Card with Animated Conic Gradient Border */}
              <div className="col-span-2 sm:col-span-3 lg:col-span-1 w-full lg:max-w-[420px]">
                <div className="lb-footer-sup relative p-5 rounded-[24px] bg-[var(--card)] shadow-[0_26px_50px_-30px_rgba(255,59,0,0.32)]">
                  <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-extrabold tracking-wider uppercase text-[var(--red)] bg-[var(--soft)] border border-[var(--red)]/20">
                    <Headphones className="w-3.5 h-3.5" />
                    <span>Official Support</span>
                  </span>

                  <h5 className="mt-3.5 font-display text-lg font-extrabold tracking-tight text-[var(--ink)]">
                    {wordmark}
                  </h5>
                  <p className="mt-0.5 text-xs sm:text-sm text-[var(--mute)] tabular-nums">
                    {site.ph || 'Official support in Bangladesh'}
                  </p>

                  <a
                    href="#courses"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate('#courses');
                    }}
                    className="lb-footer-cta relative overflow-hidden flex items-center justify-center mt-4 py-3 px-4 rounded-[14px] text-sm font-bold text-white bg-gradient-to-br from-[#ff5c1a] to-[var(--red)] shadow-[0_18px_34px_-12px_rgba(255,59,0,0.62)] hover:-translate-y-0.5 transition-transform"
                  >
                    <span>এখনই শেখা শুরু করুন</span>
                  </a>
                </div>
              </div>
            </div>

            {/* Copyright Bar */}
            <div className="relative mt-8 md:mt-11 py-4.5 border-t border-[var(--line)] text-center text-xs sm:text-sm text-[var(--mute)]">
              © 2026 {wordmark}. সব অধিকার সংরক্ষিত। · {site.ad}
            </div>
          </div>

          {/* Giant Cropped Wordmark */}
          <div
            aria-label={wordmark}
            className="lb-footer-word mx-0 sm:mx-[-8px] max-w-full text-center whitespace-nowrap leading-[0.86] font-display font-extrabold tracking-[-0.05em] text-[min(10.6vw,142px)] select-none overflow-hidden pt-[0.04em] h-[0.76em]"
            style={{
              WebkitMaskImage: 'linear-gradient(180deg, #000 40%, transparent 96%)',
              maskImage: 'linear-gradient(180deg, #000 40%, transparent 96%)',
            }}
          >
            {wordmark.split('').map((ch, idx) =>
              ch === ' ' ? (
                <span key={idx} style={{ width: '0.25em', ['--k' as string]: idx }} aria-hidden="true">
                  &nbsp;
                </span>
              ) : (
                <span key={idx} style={{ ['--k' as string]: idx }} aria-hidden="true">
                  {ch}
                </span>
              )
            )}
          </div>
        </div>
      </footer>

      {/* Legal Policy Modal */}
      {legalModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 grid place-items-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLegalModal(null);
          }}
        >
          <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-6 max-w-md w-full relative space-y-4">
            <button
              type="button"
              onClick={() => setLegalModal(null)}
              aria-label="Close"
              className="absolute right-4 top-4 text-[var(--mute)] hover:text-[var(--ink)] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="text-xs font-bold uppercase tracking-wider text-[var(--red)]">{wordmark}</div>
            <h3 className="text-xl font-bold text-[var(--ink)]">{LEGAL_COPY[legalModal].title}</h3>
            <div className="space-y-3 text-sm text-[var(--mute)] leading-relaxed">
              {LEGAL_COPY[legalModal].body.map((p, idx) => (
                <p key={idx}>{p}</p>
              ))}
            </div>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="px-4 py-2 rounded-lg bg-[var(--red)] text-white text-xs font-semibold cursor-pointer"
              >
                বুঝেছি
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
