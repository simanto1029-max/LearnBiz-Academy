import React, { useEffect, useMemo, useRef } from 'react';
import { ArrowRight, CheckCircle2, Clock, Home, ReceiptText } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getStudentDashboardUrl, resolveProductByParam } from '../utils/routing';

interface ThankYouPageProps {
  orderId: string;
  itemId: string;
  amount: number;
  method: string;
  manual: boolean;
}

export const ThankYouPage: React.FC<ThankYouPageProps> = ({
  orderId,
  itemId,
  amount,
  method,
  manual,
}) => {
  const { products, orders, user, profile, formatPrice, navigate } = useApp();
  const pixelFiredRef = useRef<string | null>(null);

  const product = useMemo(() => resolveProductByParam(itemId, products), [products, itemId]);
  const matchedOrder = useMemo(() => orders.find((o) => o.id === orderId), [orders, orderId]);

  const resolvedOrderId = orderId || matchedOrder?.id || '—';
  const resolvedAmount = Number.isFinite(amount) && amount >= 0 ? amount : matchedOrder?.amount ?? product?.price ?? 0;
  const resolvedMethod = method || matchedOrder?.method || 'Online';
  const resolvedTitle = product?.title || matchedOrder?.itemTitle || 'LearnBiz Program';
  const resolvedEmail = user?.email || matchedOrder?.userEmail || '';
  const resolvedName = profile?.displayName || user?.displayName || matchedOrder?.userName || 'Student';

  useEffect(() => {
    const dedupeKey = resolvedOrderId || itemId || 'thankyou';
    if (pixelFiredRef.current === dedupeKey) return;
    pixelFiredRef.current = dedupeKey;

    const fbqFn = (window as unknown as { fbq?: (...args: unknown[]) => void }).fbq;
    if (typeof fbqFn === 'function') {
      fbqFn('track', 'Purchase', {
        value: resolvedAmount,
        currency: 'BDT',
        content_ids: itemId ? [itemId] : [],
        content_name: resolvedTitle,
        content_type: 'product',
      });
    }
  }, [resolvedOrderId, itemId, resolvedAmount, resolvedTitle]);

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-10 sm:py-16">
      <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
        <div className="text-center space-y-3">
          <div
            className={`w-16 h-16 rounded-full grid place-items-center mx-auto ${
              manual
                ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {manual ? <Clock className="w-8 h-8" /> : <CheckCircle2 className="w-9 h-9" />}
          </div>

          <div className="text-xs font-bold uppercase tracking-wider text-[var(--red)]">
            {manual ? 'Order Received — Pending Verification' : 'Order Confirmed — Access Unlocked'}
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold">
            {manual
              ? `Thank you, ${resolvedName}! Your order has been received`
              : `Congratulations, ${resolvedName}! Your enrollment is complete`}
          </h1>

          <p className="text-sm text-[var(--mute)] max-w-md mx-auto leading-relaxed">
            {manual
              ? 'Your product will unlock in your Student Dashboard as soon as an admin verifies your Transaction ID.'
              : 'Your payment has been verified and your course or digital product is now unlocked in your Student Dashboard.'}
          </p>
        </div>

        {/* Product Card */}
        {product && (
          <div className="p-3.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] flex items-center gap-3.5">
            {product.img && (
              <img
                src={product.img}
                alt={resolvedTitle}
                referrerPolicy="no-referrer"
                className="w-20 h-14 rounded-lg object-cover border border-[var(--line)] shrink-0"
              />
            )}
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-semibold text-[var(--mute)]">Ordered Program</div>
              <div className="font-bold text-sm truncate">{resolvedTitle}</div>
            </div>
          </div>
        )}

        {/* Receipt Table */}
        <div className="p-4 sm:p-5 rounded-xl bg-[var(--bg)] border border-[var(--line)] space-y-3 text-sm tabular-nums">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--mute)] pb-2 border-b border-[var(--line)]">
            <ReceiptText className="w-4 h-4 text-[var(--red)]" />
            <span>Order Receipt</span>
          </div>

          <div className="flex justify-between gap-4">
            <span className="text-[var(--mute)]">Order ID</span>
            <span className="font-mono-num font-bold text-right">{resolvedOrderId}</span>
          </div>

          {resolvedEmail && (
            <div className="flex justify-between gap-4">
              <span className="text-[var(--mute)]">Student Email</span>
              <span className="font-medium text-right truncate">{resolvedEmail}</span>
            </div>
          )}

          <div className="flex justify-between gap-4">
            <span className="text-[var(--mute)]">Payment Method</span>
            <span className="font-semibold text-right">{resolvedMethod}</span>
          </div>

          <div className="flex justify-between gap-4">
            <span className="text-[var(--mute)]">Amount Paid</span>
            <span className="font-display font-bold text-base text-[var(--red)]">{formatPrice(resolvedAmount)}</span>
          </div>

          <div className="flex justify-between items-center gap-4 pt-2 border-t border-[var(--line)]">
            <span className="text-[var(--mute)]">Status</span>
            <span
              className={`text-xs font-bold px-2.5 py-1 rounded-md ${
                manual
                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                  : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
              }`}
            >
              {manual ? 'Pending Verification' : 'Verified & Unlocked'}
            </span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-3 pt-1">
          <button
            type="button"
            onClick={() =>
              navigate(
                manual
                  ? '/dashboard/orders'
                  : product
                    ? getStudentDashboardUrl({ product, allProducts: products })
                    : itemId
                      ? `/dashboard?play=${itemId}`
                      : '/dashboard'
              )
            }
            className="flex-1 py-3.5 px-5 rounded-xl bg-[var(--red)] hover:bg-[var(--red-d)] text-white font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>{manual ? 'View Order in Dashboard' : 'Start Learning / Download in Dashboard'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => navigate('/')}
            className="py-3.5 px-5 rounded-xl border border-[var(--line)] hover:border-[var(--red)] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>Back to Home</span>
          </button>
        </div>
      </div>
    </div>
  );
};
