import React, { useEffect, useState } from 'react';
import { CheckCircle2, CreditCard, Lock, ShieldCheck, Smartphone, Tag, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getStudentDashboardUrl } from '../utils/routing';

export const PaymentCheckoutModal: React.FC = () => {
  const {
    user,
    profile,
    site,
    products,
    checkoutTarget,
    setCheckoutTarget,
    formatPrice,
    validateCoupon,
    completeOnlineEnrollment,
    submitManualEnrollment,
    navigate,
    showToast,
  } = useApp();

  const [payMode, setPayMode] = useState<'online' | 'manual'>('online');
  const [method, setMethod] = useState<'bKash' | 'Nagad' | 'Rocket' | 'Visa' | 'Mastercard'>('bKash');
  const [phone, setPhone] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [discountAmt, setDiscountAmt] = useState(0);
  const [appliedCoupon, setAppliedCoupon] = useState('');
  const [couponMsg, setCouponMsg] = useState('');
  const [manualTrxId, setManualTrxId] = useState('');

  // Sandbox Gateway Step
  const [step, setStep] = useState<'summary' | 'sandbox' | 'success'>('summary');
  const [sandboxSession, setSandboxSession] = useState<{ tranId: string; amount: number; method: string } | null>(null);
  const [walletOrCard, setWalletOrCard] = useState('');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [receiptInfo, setReceiptInfo] = useState<{ tranId: string; amount: number; method: string; manual?: boolean } | null>(null);

  useEffect(() => {
    if (checkoutTarget) {
      setStep('summary');
      setPayMode('online');
      setMethod('bKash');
      setPhone(profile?.phone || '');
      setCouponInput('');
      setDiscountAmt(0);
      setAppliedCoupon('');
      setCouponMsg('');
      setManualTrxId('');
      setSandboxSession(null);
      setWalletOrCard('');
      setOtp('');
      setReceiptInfo(null);
    }
  }, [checkoutTarget, profile?.phone]);

  if (!checkoutTarget || !user) return null;

  const finalAmount = Math.max(0, Math.round(checkoutTarget.price - discountAmt));

  const handleApplyCoupon = async () => {
    const res = await validateCoupon(couponInput, checkoutTarget.id);
    setCouponMsg(res.message);
    if (res.valid && res.coupon) {
      const disc =
        res.coupon.type === 'pct'
          ? Math.round((checkoutTarget.price * res.coupon.val) / 100)
          : Math.min(checkoutTarget.price, res.coupon.val);
      setDiscountAmt(disc);
      setAppliedCoupon(res.coupon.code);
    } else {
      setDiscountAmt(0);
      setAppliedCoupon('');
    }
  };

  const handleStartOnlinePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const resp = await fetch('/api/payments/create-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          itemId: checkoutTarget.id,
          itemTitle: checkoutTarget.title,
          amount: finalAmount,
          customerName: user.displayName || profile?.displayName || 'Student',
          customerEmail: user.email || '',
          customerPhone: phone || '01700000000',
          method,
          couponCode: appliedCoupon,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        showToast(data.error || 'পেমেন্ট শুরু করা যায়নি');
        return;
      }

      if (data.mode === 'instant_free' && data.verified) {
        await completeOnlineEnrollment({
          product: checkoutTarget,
          amount: 0,
          couponCode: appliedCoupon,
          method,
          tranId: data.tranId,
          paymentToken: data.paymentToken,
          phone,
        });
        const prodId = checkoutTarget.id;
        setCheckoutTarget(null);
        navigate(
          `/thank-you?orderId=${encodeURIComponent(data.tranId)}&itemId=${encodeURIComponent(prodId)}&amount=0&method=${encodeURIComponent(method)}&mode=online`
        );
        return;
      }

      if (data.mode === 'redirect' && data.gatewayUrl) {
        window.location.assign(data.gatewayUrl);
        return;
      }

      if (data.mode === 'sandbox') {
        setSandboxSession({ tranId: data.tranId, amount: data.amount, method: data.method });
        setWalletOrCard(phone || '01700000000');
        setStep('sandbox');
      }
    } catch {
      showToast('সার্ভারের সাথে সংযোগ করতে সমস্যা হয়েছে');
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteSandbox = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sandboxSession) return;
    setLoading(true);
    try {
      const resp = await fetch('/api/payments/sandbox/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tranId: sandboxSession.tranId,
          accountRef: walletOrCard,
          otp: otp.trim(),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        showToast(data.error || 'পেমেন্ট যাচাই ব্যর্থ হয়েছে');
        return;
      }

      await completeOnlineEnrollment({
        product: checkoutTarget,
        amount: data.amount,
        couponCode: appliedCoupon,
        method: data.method,
        tranId: data.tranId,
        paymentToken: data.paymentToken,
        phone,
      });

      const prodId = checkoutTarget.id;
      setCheckoutTarget(null);
      navigate(
        `/thank-you?orderId=${encodeURIComponent(data.tranId)}&itemId=${encodeURIComponent(prodId)}&amount=${encodeURIComponent(String(data.amount))}&method=${encodeURIComponent(data.method)}&mode=online`
      );
    } catch {
      showToast('পেমেন্ট সম্পন্ন করতে সমস্যা হয়েছে');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualTrxId.trim()) return;
    setLoading(true);
    try {
      const orderId = await submitManualEnrollment({
        product: checkoutTarget,
        amount: finalAmount,
        couponCode: appliedCoupon,
        method,
        trxId: manualTrxId,
        phone,
      });
      const prodId = checkoutTarget.id;
      setCheckoutTarget(null);
      navigate(
        `/thank-you?orderId=${encodeURIComponent(orderId)}&itemId=${encodeURIComponent(prodId)}&amount=${encodeURIComponent(String(finalAmount))}&method=${encodeURIComponent(method)}&mode=manual`
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 grid place-items-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) setCheckoutTarget(null);
      }}
    >
      <div className="bg-[var(--card)] text-[var(--ink)] border border-[var(--line)] rounded-2xl w-full max-w-lg max-h-[92vh] overflow-y-auto p-6 relative">
        <button
          type="button"
          onClick={() => !loading && setCheckoutTarget(null)}
          aria-label="Close checkout"
          className="absolute right-4 top-4 text-[var(--mute)] hover:text-[var(--ink)] cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {step === 'summary' && (
          <div className="space-y-5">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--red)]">Secure Checkout</span>
              <h3 className="text-xl font-bold mt-1">{checkoutTarget.title}</h3>
            </div>

            {/* Price Breakdown + Coupon */}
            <div className="p-4 rounded-xl bg-[var(--bg)] border border-[var(--line)] space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-[var(--mute)]">মূল্য</span>
                <span className="font-semibold tabular-nums">{formatPrice(checkoutTarget.price)}</span>
              </div>
              {discountAmt > 0 && (
                <div className="flex justify-between text-sm text-emerald-600">
                  <span>কুপন ছাড় ({appliedCoupon})</span>
                  <span className="font-semibold tabular-nums">-{formatPrice(discountAmt)}</span>
                </div>
              )}
              <div className="pt-2 border-t border-[var(--line)] flex justify-between items-baseline">
                <span className="font-bold">সর্বমোট প্রদেয়</span>
                <span className="font-display font-bold text-2xl text-[var(--red)] tabular-nums">
                  {formatPrice(finalAmount)}
                </span>
              </div>

              <div className="pt-2 flex flex-col xs:flex-row sm:flex-row gap-2">
                <div className="relative flex-1 min-w-0">
                  <Tag className="w-3.5 h-3.5 text-[var(--mute)] absolute left-3 top-3" />
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="কুপন কোড (যেমন: LEARNBIZ20)"
                    className="w-full min-w-0 pl-8 pr-3 py-2 rounded-lg border border-[var(--line)] bg-[var(--card)] text-xs uppercase"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleApplyCoupon}
                  className="px-4 py-2 rounded-lg border border-[var(--line)] hover:border-[var(--red)] text-xs font-semibold cursor-pointer shrink-0"
                >
                  Apply
                </button>
              </div>
              {couponMsg && (
                <p className={`text-xs ${appliedCoupon ? 'text-emerald-600' : 'text-[var(--red)]'}`}>{couponMsg}</p>
              )}
            </div>

            {/* Payment Mode Switcher */}
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[var(--bg)] border border-[var(--line)]">
              <button
                type="button"
                onClick={() => setPayMode('online')}
                className={`py-2 px-2.5 sm:px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  payMode === 'online' ? 'bg-[var(--red)] text-white' : 'text-[var(--ink)]'
                }`}
              >
                <CreditCard className="w-3.5 h-3.5 shrink-0" />
                <span>অনলাইন পেমেন্ট</span>
              </button>
              <button
                type="button"
                onClick={() => setPayMode('manual')}
                className={`py-2 px-2.5 sm:px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  payMode === 'manual' ? 'bg-[var(--red)] text-white' : 'text-[var(--ink)]'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5 shrink-0" />
                <span>ম্যানুয়াল TrxID</span>
              </button>
            </div>

            {payMode === 'online' ? (
              <form onSubmit={handleStartOnlinePayment} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[var(--mute)] mb-2">পেমেন্ট মাধ্যম নির্বাচন করুন</label>
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                    {(['bKash', 'Nagad', 'Rocket', 'Visa', 'Mastercard'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setMethod(m)}
                        className={`py-2 px-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                          method === m
                            ? 'border-[var(--red)] bg-[var(--soft)] text-[var(--red)]'
                            : 'border-[var(--line)] bg-[var(--bg)] text-[var(--ink)]'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="block text-xs font-semibold space-y-1.5">
                  <span>মোবাইল নম্বর</span>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="017XXXXXXXX"
                    className="w-full px-3 py-2.5 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-sm font-normal tabular-nums"
                  />
                </label>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl bg-[var(--red)] hover:bg-[var(--red-d)] text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                >
                  <Lock className="w-4 h-4" />
                  <span>{loading ? 'গেটওয়ে সংযোগ হচ্ছে...' : `পেমেন্ট করুন (${formatPrice(finalAmount)})`}</span>
                </button>
              </form>
            ) : (
              <form onSubmit={handleSubmitManual} className="space-y-4">
                <div className="p-3.5 rounded-xl bg-[var(--soft)] border border-[var(--line)] text-xs leading-relaxed whitespace-pre-line">
                  {site.payinfo}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block text-xs font-semibold space-y-1.5">
                    <span>মাধ্যম</span>
                    <select
                      value={method}
                      onChange={(e) => setMethod(e.target.value as typeof method)}
                      className="w-full px-3 py-2.5 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-sm font-normal"
                    >
                      <option value="bKash">bKash</option>
                      <option value="Nagad">Nagad</option>
                      <option value="Rocket">Rocket</option>
                    </select>
                  </label>
                  <label className="block text-xs font-semibold space-y-1.5">
                    <span>ফোন নম্বর</span>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="017XXXXXXXX"
                      className="w-full px-3 py-2.5 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-sm font-normal tabular-nums"
                    />
                  </label>
                </div>

                <label className="block text-xs font-semibold space-y-1.5">
                  <span>Transaction ID (TrxID)</span>
                  <input
                    type="text"
                    required
                    value={manualTrxId}
                    onChange={(e) => setManualTrxId(e.target.value)}
                    placeholder="যেমন: BGH82K91LP"
                    className="w-full px-3 py-2.5 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-sm font-normal uppercase"
                  />
                </label>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl bg-[var(--red)] hover:bg-[var(--red-d)] text-white font-bold text-sm transition-colors cursor-pointer disabled:opacity-60"
                >
                  {loading ? 'জমা হচ্ছে...' : 'তথ্য জমা দিন'}
                </button>
              </form>
            )}
          </div>
        )}

        {step === 'sandbox' && sandboxSession && (
          <form onSubmit={handleCompleteSandbox} className="space-y-5">
            <div className="p-4 rounded-xl bg-[#1c1b1a] text-white flex items-center justify-between">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-neutral-400">
                  LearnBiz Payment Gateway ({sandboxSession.method})
                </div>
                <div className="font-display font-bold text-2xl mt-1 tabular-nums">
                  {formatPrice(sandboxSession.amount)}
                </div>
              </div>
              <ShieldCheck className="w-8 h-8 text-emerald-400" />
            </div>

            <div className="p-3 rounded-xl bg-[var(--soft)] border border-[var(--line)] text-xs">
              স্যান্ডবক্স টেস্ট গেটওয়ে: যেকোনো মোবাইল/কার্ড নম্বর এবং OTP হিসেবে <strong className="font-mono-num">123456</strong> ব্যবহার করুন।
            </div>

            <label className="block text-xs font-semibold space-y-1.5">
              <span>{sandboxSession.method === 'Visa' || sandboxSession.method === 'Mastercard' ? 'Card Number' : `${sandboxSession.method} Account Number`}</span>
              <input
                type="text"
                required
                value={walletOrCard}
                onChange={(e) => setWalletOrCard(e.target.value)}
                placeholder={sandboxSession.method === 'Visa' || sandboxSession.method === 'Mastercard' ? '4111 •••• •••• 1111' : '017XXXXXXXX'}
                className="w-full px-3 py-2.5 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-sm font-normal font-mono-num"
              />
            </label>

            <label className="block text-xs font-semibold space-y-1.5">
              <span>Verification OTP (Test: 123456)</span>
              <input
                type="text"
                required
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="123456"
                className="w-full px-3 py-2.5 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-sm font-normal font-mono-num tracking-widest"
              />
            </label>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setStep('summary')}
                disabled={loading}
                className="px-4 py-2.5 rounded-xl border border-[var(--line)] text-sm font-semibold cursor-pointer"
              >
                ফিরে যান
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm transition-colors cursor-pointer disabled:opacity-60"
              >
                {loading ? 'ভেরিফাই হচ্ছে...' : 'পেমেন্ট নিশ্চিত করুন'}
              </button>
            </div>
          </form>
        )}

        {step === 'success' && receiptInfo && (
          <div className="text-center py-4 space-y-4">
            <div className="w-14 h-14 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-600 grid place-items-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h3 className="text-2xl font-bold">
              {receiptInfo.manual ? 'অনুরোধ জমা হয়েছে!' : 'ভর্তি সম্পন্ন হয়েছে!'}
            </h3>
            <p className="text-sm text-[var(--mute)]">
              {receiptInfo.manual
                ? 'অ্যাডমিন আপনার Transaction ID যাচাই করার পর ড্যাশবোর্ডে কোর্সটি আনলক হবে।'
                : 'আপনার পেমেন্ট ভেরিফাই হয়েছে এবং কোর্সটি আপনার স্টুডেন্ট ড্যাশবোর্ডে আনলক হয়েছে।'}
            </p>

            <div className="p-4 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-left text-xs space-y-2 tabular-nums">
              <div className="flex justify-between">
                <span className="text-[var(--mute)]">Transaction ID</span>
                <span className="font-mono-num font-semibold">{receiptInfo.tranId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--mute)]">Method</span>
                <span className="font-semibold">{receiptInfo.method}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--mute)]">Paid Amount</span>
                <span className="font-semibold">{formatPrice(receiptInfo.amount)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                const targetProd = checkoutTarget;
                const isManual = receiptInfo.manual;
                setCheckoutTarget(null);
                navigate(
                  isManual
                    ? '/dashboard/orders'
                    : getStudentDashboardUrl({ product: targetProd, allProducts: products })
                );
              }}
              className="w-full py-3 rounded-xl bg-[var(--red)] hover:bg-[var(--red-d)] text-white font-bold text-sm cursor-pointer"
            >
              {receiptInfo.manual ? 'ড্যাশবোর্ডে অর্ডার দেখুন' : 'ড্যাশবোর্ডে ক্লাস শুরু করুন'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
