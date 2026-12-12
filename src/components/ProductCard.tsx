import React, { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, FileText, PlayCircle, Star, Users } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Product } from '../types';
import { getProductUrl } from '../utils/routing';

interface ProductCardProps {
  product: Product;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product }) => {
  const { products, navigate, formatPrice, getUserEnrollment, getEnrolledCount, reviews } = useApp();
  const [imgError, setImgError] = useState(false);

  const enrolled = Boolean(getUserEnrollment(product.id));
  const enrolledCount = getEnrolledCount(product.id, product.baseEnrolled);

  // Compute product rating from approved reviews, falling back gracefully to overall academy rating
  const { ratingAvg, ratingCount } = useMemo(() => {
    const approved = reviews.filter((r) => r.status === 'approved');
    const itemRevs = approved.filter((r) => r.itemId === product.id);
    const source = itemRevs.length > 0 ? itemRevs : approved;
    if (source.length === 0) return { ratingAvg: '5.0', ratingCount: 1 };
    const sum = source.reduce((acc, r) => acc + (Number(r.rating) || 5), 0);
    return {
      ratingAvg: (sum / source.length).toFixed(1),
      ratingCount: itemRevs.length > 0 ? itemRevs.length : approved.length,
    };
  }, [reviews, product.id]);

  const isDigital = product.type === 'ebook' || product.type === 'template';
  const canDownload = isDigital ? product.allowDownload !== false : false;
  const canReadOnline = isDigital ? !canDownload || product.allowOnlineRead === true : false;

  // Parse up to 2 crisp tags matching the reference layout
  const [primaryBadge, secondaryBadge] = useMemo(() => {
    const parsed = (product.badges || '')
      .split(',')
      .map((b) => b.trim().toUpperCase())
      .filter(Boolean);

    const fallbackPrimary =
      product.type === 'ebook'
        ? 'EBOOK EDITION'
        : product.type === 'template'
          ? 'SHOP PRODUCT'
          : product.type === 'master'
            ? 'MASTERCLASS'
            : 'FULL COURSE';

    const fallbackSecondary =
      product.type === 'ebook'
        ? canDownload
          ? canReadOnline
            ? 'PDF & READER'
            : 'PDF DOWNLOAD'
          : 'READ ONLINE'
        : product.type === 'template'
          ? canDownload
            ? canReadOnline
              ? 'DIGITAL & READER'
              : 'DIGITAL ACCESS'
            : 'READ ONLINE'
          : 'RECORDED';

    if (parsed.length >= 2) return [parsed[0], parsed[1]];
    if (parsed.length === 1) {
      if (parsed[0].includes('PDF') || parsed[0].includes('DOWNLOAD') || parsed[0].includes('RECORDED')) {
        return [fallbackPrimary, parsed[0]];
      }
      return [parsed[0], fallbackSecondary];
    }
    return [fallbackPrimary, fallbackSecondary];
  }, [product.badges, product.type, canDownload, canReadOnline]);

  const totalLessons = product.modules.reduce((acc, m) => acc + m.lessons.length, 0);
  const specText =
    product.size ||
    (totalLessons > 0
      ? `${totalLessons}টি লেসন`
      : product.type === 'ebook'
        ? 'PDF Guide'
        : 'Shop Product');

  const isFree = product.price <= 0;
  const ctaLabel = enrolled
    ? 'Continue'
    : isFree
      ? isDigital
        ? canDownload
          ? 'Free Download'
          : 'Read Online'
        : 'Free Access'
      : product.type === 'ebook'
        ? 'Get eBook'
        : product.type === 'template'
          ? 'Buy Now'
          : 'Enroll Now';

  const handleOpen = () => {
    navigate(getProductUrl(product, products));
  };

  return (
    <article
      tabIndex={0}
      role="link"
      onClick={handleOpen}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleOpen();
        }
      }}
      className="group bg-[var(--card)] border border-[var(--line)] hover:border-[var(--red)]/55 rounded-[22px] overflow-hidden flex flex-col cursor-pointer shadow-[0_12px_32px_-20px_rgba(15,23,42,0.14)] hover:shadow-[0_26px_50px_-22px_rgba(255,59,0,0.22)] transition-all duration-300 ease-out hover:-translate-y-1.5 active:scale-[0.985]"
    >
      {/* Top Cover Artwork */}
      <div className="relative aspect-[16/10] bg-neutral-900 overflow-hidden">
        {!imgError && product.img ? (
          <img
            src={product.img}
            alt={product.title}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500 ease-out"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#ff3b00] to-[#111827] p-5 flex items-end">
            <span className="text-white font-display font-bold text-lg leading-snug">{product.title}</span>
          </div>
        )}
      </div>

      {/* Card Body */}
      <div className="p-5 sm:p-5.5 flex flex-col gap-3 flex-1">
        {/* Dual Tag Pills */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#161922] dark:bg-white text-white dark:text-[#111216] text-[10px] font-extrabold tracking-[0.06em] uppercase">
            {primaryBadge}
          </span>
          <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#eef2ff] dark:bg-indigo-950/70 text-[#4338ca] dark:text-indigo-300 text-[10px] font-extrabold tracking-[0.06em] uppercase">
            {secondaryBadge}
          </span>
        </div>

        {/* Bold Title */}
        <h3 className="text-lg sm:text-[19px] font-extrabold text-[var(--ink)] leading-snug line-clamp-2 group-hover:text-[var(--red)] transition-colors duration-200">
          {product.title}
        </h3>

        {/* Short 2-Line Summary */}
        {product.desc && (
          <p className="text-[13px] sm:text-sm text-[var(--mute)] leading-relaxed line-clamp-2">
            {product.desc}
          </p>
        )}

        {/* Meta Info Row */}
        <div className="pt-0.5 flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-xs text-[var(--mute)] tabular-nums">
          <span className="inline-flex items-center gap-1 font-semibold text-[var(--ink)]">
            <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400 shrink-0" />
            <span>
              {ratingAvg} <span className="font-normal text-[var(--mute)]">({ratingCount})</span>
            </span>
          </span>

          <span className="inline-flex items-center gap-1">
            {isDigital ? (
              <FileText className="w-3.5 h-3.5 shrink-0 opacity-80" />
            ) : (
              <PlayCircle className="w-3.5 h-3.5 shrink-0 opacity-80" />
            )}
            <span>{specText}</span>
          </span>

          {product.who && (
            <span className="inline-flex items-center gap-1 max-w-[160px] truncate">
              <BookOpen className="w-3.5 h-3.5 shrink-0 opacity-80" />
              <span className="truncate">by {product.who}</span>
            </span>
          )}

          <span className="inline-flex items-center gap-1">
            <Users className="w-3.5 h-3.5 shrink-0 opacity-80" />
            <span>
              {enrolledCount}+ {product.type === 'ebook' ? 'Readers' : 'Students'}
            </span>
          </span>
        </div>

        {/* Price & Action CTA */}
        <div className="mt-auto pt-3.5 border-t border-[var(--line)] flex items-end justify-between gap-3">
          <div className="tabular-nums">
            {product.oldPrice && product.oldPrice > product.price && (
              <div className="text-xs sm:text-[13px] text-[var(--mute)] line-through leading-none mb-1">
                {formatPrice(product.oldPrice)}
              </div>
            )}
            <div className="font-display font-extrabold text-2xl text-[var(--red)] leading-none">
              {isFree ? 'Free' : formatPrice(product.price)}
            </div>
          </div>

          <span className="lb-btn-shine inline-flex items-center gap-1.5 px-4 sm:px-5 py-2.5 rounded-xl bg-gradient-to-r from-[var(--red)] to-[#ff5c1a] text-white text-sm font-bold whitespace-nowrap shrink-0 shadow-[0_12px_24px_-10px_rgba(255,59,0,0.62)]">
            <span>{ctaLabel}</span>
            <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
          </span>
        </div>
      </div>
    </article>
  );
};
