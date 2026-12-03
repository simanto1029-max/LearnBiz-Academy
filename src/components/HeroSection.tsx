import React from 'react';
import { motion } from 'motion/react';
import { ArrowRight, BookOpen, GraduationCap, Layers, PlayCircle, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PREMIUM_EASE } from './MotionPrimitives';

interface HeroSectionProps {
  courseCount: number;
  resourceCount: number;
  instructorCount: number;
  onOpenVideo: () => void;
}

const LEFT_PATHS = [
  'M -40 8 C 240 16, 370 205, 585 212',
  'M -40 46 C 230 58, 365 208, 585 212',
  'M -40 86 C 225 100, 368 210, 585 212',
  'M -40 128 C 228 140, 372 212, 585 212',
  'M -40 168 C 232 178, 380 214, 585 212',
  'M -40 206 C 240 210, 395 216, 585 212',
];

const RIGHT_PATHS = [
  'M 1240 8 C 960 16, 830 205, 615 212',
  'M 1240 46 C 970 58, 835 208, 615 212',
  'M 1240 86 C 975 100, 832 210, 615 212',
  'M 1240 128 C 972 140, 828 212, 615 212',
  'M 1240 168 C 968 178, 820 214, 615 212',
  'M 1240 206 C 960 210, 805 216, 615 212',
];

export const HeroSection: React.FC<HeroSectionProps> = ({
  courseCount,
  resourceCount,
  instructorCount,
  onOpenVideo,
}) => {
  const { site, navigate } = useApp();

  const h2Parts = (site.h2 || '').trim().split(' ');
  const h2Last = h2Parts.pop() || '';
  const h2Lead = h2Parts.join(' ');
  const brandName = site.sn || 'LearnBiz Academy';

  const floatingTiles = [
    {
      id: 'courses',
      label: 'Courses',
      href: '#courses',
      pos: 'left-[4%] sm:left-[11%] md:left-[15%] top-[8%] sm:top-[6%]',
      floatClass: 'lb-hero-float',
      tileClass:
        'bg-gradient-to-br from-[#ff5c38] to-[#ff3b00] text-white border border-white/20 shadow-[0_16px_34px_-12px_rgba(255,59,0,0.45)]',
      icon: <PlayCircle className="w-5 h-5 sm:w-6 sm:h-6" />,
    },
    {
      id: 'ebooks',
      label: 'eBooks',
      href: '#ebooks',
      pos: 'left-[19%] sm:left-[23%] md:left-[27%] bottom-[16%] sm:bottom-[14%]',
      floatClass: 'lb-hero-float-delay',
      tileClass:
        'bg-gradient-to-br from-[#ef1e26] to-[#c4111d] text-white border border-white/20 shadow-[0_16px_34px_-12px_rgba(220,38,38,0.45)]',
      icon: <BookOpen className="w-5 h-5 sm:w-6 sm:h-6" />,
    },
    {
      id: 'shop',
      label: 'Templates',
      href: '#shop',
      pos: 'right-[19%] sm:right-[23%] md:right-[27%] bottom-[20%] sm:bottom-[16%]',
      floatClass: 'lb-hero-float',
      tileClass:
        'bg-[var(--card)] text-[var(--ink)] border border-[var(--line)] shadow-[0_16px_36px_-14px_rgba(15,23,42,0.14)]',
      icon: <Layers className="w-5 h-5 sm:w-6 sm:h-6 text-[var(--red)]" />,
    },
    {
      id: 'access',
      label: 'Instant Access',
      href: '#programs',
      pos: 'right-[4%] sm:right-[11%] md:right-[15%] top-[6%] sm:top-[4%]',
      floatClass: 'lb-hero-float-delay',
      tileClass:
        'bg-[var(--card)] text-[#0ea5e9] border border-[var(--line)] shadow-[0_16px_36px_-14px_rgba(14,165,233,0.2)]',
      icon: <ShieldCheck className="w-5 h-5 sm:w-6 sm:h-6" />,
    },
  ];

  return (
    <section className="relative overflow-hidden bg-transparent pt-8 sm:pt-12 md:pt-16 pb-6 sm:pb-8">
      {/* Subtle Top Radial Illumination */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[340px] opacity-75"
        style={{
          background:
            'radial-gradient(ellipse 68% 55% at 50% 0%, rgba(255,59,0,0.055), transparent 72%)',
        }}
      />

      {/* Centered Display Copy + CTA */}
      <div className="max-w-[1040px] mx-auto px-4 md:px-7 text-center relative z-20">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: PREMIUM_EASE }}
        >
          <h1 className="font-display font-bold text-[clamp(30px,5.1vw,62px)] leading-[1.13] tracking-[-0.028em] text-[var(--ink)] text-balance max-w-[18ch] mx-auto">
            {site.h1}{' '}
            <span className="inline-block">
              {h2Lead ? `${h2Lead} ` : ''}
              <span className="bg-gradient-to-r from-[var(--red)] to-[#ff6a2b] bg-clip-text text-transparent">
                {h2Last}
              </span>
            </span>
          </h1>
        </motion.div>

        <motion.p
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.08, ease: PREMIUM_EASE }}
          className="text-[var(--mute)] text-sm sm:text-base md:text-lg max-w-[54ch] mx-auto mt-4 leading-relaxed"
        >
          {site.hp}
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.16, ease: PREMIUM_EASE }}
          className="mt-6 sm:mt-7 flex flex-col items-center gap-3"
        >
          <a
            href="#programs"
            onClick={(e) => {
              e.preventDefault();
              navigate('#programs');
            }}
            className="lb-btn-shine inline-flex items-center justify-center gap-2 px-7 sm:px-8 py-3.5 rounded-full bg-gradient-to-r from-[var(--red)] to-[#ff5c1a] text-white font-semibold text-sm sm:text-base whitespace-nowrap shadow-[0_18px_36px_-12px_rgba(255,59,0,0.62)]"
          >
            <span>শুরু করুন</span>
            <ArrowRight className="w-4 h-4" />
          </a>

          <div className="flex items-center justify-center gap-2 text-xs sm:text-sm text-[var(--mute)] flex-wrap">
            <span>কীভাবে কোর্স শুরু করবেন?</span>
            <button
              type="button"
              onClick={onOpenVideo}
              className="lb-press inline-flex items-center gap-1 font-semibold text-[var(--ink)] hover:text-[var(--red)] cursor-pointer"
            >
              <span>ভিডিও গাইড দেখুন</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </motion.div>
      </div>

      {/* Pulled-Up Radiating Vector Arcs & 5-Card Interactive Constellation */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.65, delay: 0.2, ease: PREMIUM_EASE }}
        className="relative max-w-[1320px] mx-auto -mt-3 sm:-mt-8 md:-mt-12 h-[175px] sm:h-[215px] md:h-[240px] select-none z-10"
      >
        {/* Soft Bottom Aura behind Central Hub */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 bottom-0 -translate-x-1/2 w-[min(620px,92vw)] h-[130px] opacity-55 blur-2xl"
          style={{
            background: 'radial-gradient(closest-side, rgba(255,59,0,0.18), transparent)',
          }}
        />

        {/* Crisp Curved SVG Beams */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 250"
          preserveAspectRatio="none"
          className="w-full h-full pointer-events-none"
        >
          <defs>
            <linearGradient id="lbBeamGradL" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#ff3b00" stopOpacity="0.06" />
              <stop offset="45%" stopColor="#ff3b00" stopOpacity="0.3" />
              <stop offset="100%" stopColor="#ff5c1a" stopOpacity="0.6" />
            </linearGradient>
            <linearGradient id="lbBeamGradR" x1="100%" y1="0%" x2="0%" y2="0%">
              <stop offset="0%" stopColor="#ff3b00" stopOpacity="0.06" />
              <stop offset="45%" stopColor="#ff3b00" stopOpacity="0.3" />
              <stop offset="100%" stopColor="#ff5c1a" stopOpacity="0.6" />
            </linearGradient>
          </defs>

          <g fill="none" strokeWidth="1.25">
            {LEFT_PATHS.map((d, i) => (
              <React.Fragment key={`l-${i}`}>
                <path d={d} stroke="url(#lbBeamGradL)" />
                {i % 2 === 0 && (
                  <path
                    d={d}
                    stroke="#ff3b00"
                    strokeOpacity="0.65"
                    strokeWidth="1.6"
                    className="lb-hero-beam-flow"
                    style={{ animationDelay: `${i * 0.6}s` }}
                  />
                )}
              </React.Fragment>
            ))}

            {RIGHT_PATHS.map((d, i) => (
              <React.Fragment key={`r-${i}`}>
                <path d={d} stroke="url(#lbBeamGradR)" />
                {i % 2 === 1 && (
                  <path
                    d={d}
                    stroke="#ff3b00"
                    strokeOpacity="0.65"
                    strokeWidth="1.6"
                    className="lb-hero-beam-flow"
                    style={{ animationDelay: `${i * 0.55 + 0.3}s` }}
                  />
                )}
              </React.Fragment>
            ))}
          </g>
        </svg>

        {/* Floating Interactive Feature Tiles (4 outer cards) */}
        {floatingTiles.map((tile) => (
          <button
            key={tile.id}
            type="button"
            onClick={() => navigate(tile.href)}
            title={tile.label}
            aria-label={tile.label}
            className={`group absolute ${tile.pos} ${tile.floatClass} z-10 flex flex-col items-center gap-1 cursor-pointer`}
          >
            <span
              className={`w-11 h-11 sm:w-14 sm:h-14 rounded-2xl grid place-items-center transition-transform duration-200 group-hover:scale-110 group-active:scale-95 ${tile.tileClass}`}
            >
              {tile.icon}
            </span>
            <span className="hidden sm:inline text-[11px] font-semibold text-[var(--mute)] group-hover:text-[var(--ink)] transition-colors whitespace-nowrap">
              {tile.label}
            </span>
          </button>
        ))}

        {/* 5th Card: Central Anchor Hub Icon */}
        <motion.button
          type="button"
          onClick={() => navigate('#programs')}
          whileHover={{ scale: 1.07, y: -2 }}
          whileTap={{ scale: 0.94 }}
          transition={{ type: 'spring', stiffness: 420, damping: 24 }}
          aria-label={`${brandName} Programs`}
          className="absolute left-1/2 bottom-2 sm:bottom-3 -translate-x-1/2 z-20 w-15 h-15 sm:w-20 sm:h-20 rounded-2xl sm:rounded-3xl bg-gradient-to-br from-[#ff6a2b] to-[var(--red)] text-white grid place-items-center shadow-[0_22px_48px_-10px_rgba(255,59,0,0.65)] ring-4 ring-[var(--bg)] cursor-pointer"
        >
          {site.logo ? (
            <img
              src={site.logo}
              alt={brandName}
              referrerPolicy="no-referrer"
              className="w-8 h-8 sm:w-10 sm:h-10 object-contain brightness-0 invert"
            />
          ) : (
            <GraduationCap className="w-7 h-7 sm:w-10 sm:h-10 stroke-[2]" />
          )}
        </motion.button>
      </motion.div>

      {/* Clean Unboxed Live Platform Metrics */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.6, delay: 0.32 }}
        className="max-w-[1040px] mx-auto px-4 mt-3 sm:mt-4 flex items-center justify-center flex-wrap gap-x-3 gap-y-1 text-xs sm:text-sm text-[var(--mute)] tabular-nums"
      >
        <span>
          <strong className="text-[var(--ink)] font-semibold">{courseCount}+</strong> প্র্যাক্টিক্যাল কোর্স
        </span>
        <span aria-hidden="true">·</span>
        <span>
          <strong className="text-[var(--ink)] font-semibold">{resourceCount}+</strong> eBook ও টেমপ্লেট
        </span>
        {instructorCount > 0 && (
          <>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="text-[var(--ink)] font-semibold">{instructorCount}</strong> অভিজ্ঞ মেন্টর
            </span>
          </>
        )}
      </motion.div>
    </section>
  );
};
