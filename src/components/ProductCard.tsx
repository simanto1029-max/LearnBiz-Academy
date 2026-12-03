import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Product } from '../types';

interface ProductCardProps {
  product: Product;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product }) => {
  const { navigate, formatPrice, getUserEnrollment } = useApp();
  const [imgError, setImgError] = useState(false);

  const enrolled = Boolean(getUserEnrollment(product.id));
  const discountPct =
    product.oldPrice && product.oldPrice > product.price
      ? Math.round((1 - product.price / product.oldPrice) * 100)
      : 0;

  const handleOpen = () => {
    navigate(`#c/${product.id}`);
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
      className="group bg-[var(--card)] border border-[var(--line)] hover:border-[var(--red)]/60 rounded-2xl overflow-hidden flex flex-col cursor-pointer shadow-[0_10px_28px_-18px_rgba(15,23,42,0.12)] hover:shadow-[0_26px_48px_-22px_rgba(255,59,0,0.22)] transition-all duration-300 ease-out hover:-translate-y-1.5 active:scale-[0.985]"
    >
      <div className="relative aspect-video bg-neutral-900 overflow-hidden">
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

      <div className="p-5 flex flex-col gap-4 flex-1">
        <h3 className="text-lg font-bold text-[var(--ink)] leading-snug line-clamp-2 group-hover:text-[var(--red)] transition-colors duration-200">
          {product.title}
        </h3>

        <div className="mt-auto pt-3.5 border-t border-[var(--line)] flex items-center justify-between gap-3">
          <div className="space-y-0.5 tabular-nums">
            {product.oldPrice && product.oldPrice > product.price && (
              <div className="flex items-center gap-2 text-xs">
                <s className="text-[var(--mute)]">{formatPrice(product.oldPrice)}</s>
                {discountPct > 0 && (
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">
                    {discountPct}% ছাড়
                  </span>
                )}
              </div>
            )}
            <div className="font-display font-extrabold text-xl text-[var(--red)] leading-tight">
              {formatPrice(product.price)}
            </div>
          </div>

          <span className="lb-btn-shine inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[var(--red)] to-[#ff5c1a] text-white text-sm font-bold whitespace-nowrap shrink-0 shadow-[0_10px_20px_-8px_rgba(255,59,0,0.55)]">
            <span>{enrolled ? 'Continue' : product.type === 'ebook' ? 'Get eBook' : 'Enroll'}</span>
            <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
          </span>
        </div>
      </div>
    </article>
  );
};
