import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  Smartphone,
  Tag,
  UserCheck,
  User as UserIcon,
} from 'lucide-react';
import { auth } from '../firebase';
import { useApp } from '../context/AppContext';

interface CheckoutPageProps {
  id: string;
}

export const CheckoutPage: React.FC<CheckoutPageProps> = ({ id }) => {
  const {
    user,
    profile,
    site,
    products,
    formatPrice,
    getUserEnrollment,
    validateCoupon,
    loginWithGoogle,
    loginWithEmail,
    registerWithEmail,
    sendForgotPasswordEmail,
    completeOnlineEnrollment,
    submitManualEnrollment,
    navigate,
    showToast,
  } = useApp();

  const product = useMemo(() => products.find((p) => p.id === id), [products, id]);
  const existingEnrollment = product ? getUserEnrollment(product.id) : undefined;

  // Guest auth state
  const [authMode, setAuthMode] = useState<'register' | 'login'>('register');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [accountError, setAccountError] = useState<string | null>(null);
  const [duplicateEmailDetected, setDuplicateEmailDetected] = useState(false);
  const [resetSentMsg, setResetSentMsg] = useState<string | null>(null);
  const [googleBusy, setGoogleBusy] = useState(false);

  // Payment state
  const [payMode, setPayMode] = useState<'online' | 'manual'>('online');
  const [method, setMethod] = useState<'bKash' | 'Nagad' | 'Rocket' | 'Visa' | 'Mastercard'>('bKash');
  const [couponInput, setCouponInput] = useState('');
  const [discountAmt, setDiscountAmt] = useState(0);
  const [appliedCoupon, setAppliedCoupon] = useState('');
  const [couponMsg, setCouponMsg] = useState('');
  const [manualTrxId, setManualTrxId] = useState('');

  // Sandbox step
  const [step, setStep] = useState<'summary' | 'sandbox'>('summary');
  const [sandboxSession, setSandboxSession] = useState<{
    tranId: string;
    amount: number;
    method: string;
    sessionToken?: string;
  } | null>(null);
  const [walletOrCard, setWalletOrCard] = useState('');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);

  const authUserRef = useRef<User | null>(null);
  const accountSectionRef = useRef<HTMLDivElement | null>(null);
  const passwordInputRef = useRef<HTMLInputElement | null>(null);
  const pixelFiredRef = useRef<string | null>(null);

  useEffect(() => {
    if (profile?.phone && !phone) {
      setPhone(profile.phone);
    }
    if (profile?.displayName && !fullName) {
      setFullName(profile.displayName);
    }
  }, [profile?.phone, profile?.displayName, phone, fullName]);

  useEffect(() => {
    setStep('summary');
    setDiscountAmt(0);
    setAppliedCoupon('');
    setCouponMsg('');
    setCouponInput('');
    setManualTrxId('');
    setSandboxSession(null);
    setOtp('');
    setAccountError(null);
    setDuplicateEmailDetected(false);
    setResetSentMsg(null);
  }, [id]);

  // Fire Meta Pixel InitiateCheckout safely if installed
  useEffect(() => {
    if (!product || pixelFiredRef.current === product.id) return;
    pixelFiredRef.current = product.id;
    const fbqFn = (window as unknown as { fbq?: (...args: unknown[]) => void }).fbq;
    if (typeof fbqFn === 'function') {
      fbqFn('track', 'InitiateCheckout', {
        content_ids: [product.id],
        content_name: product.title,
        content_type: 'product',
        value: product.price,
        currency: 'BDT',
      });
    }
  }, [product]);

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-bold">Product Not Found</h1>
        <p className="text-sm text-[var(--mute)]">This course or digital product is currently unavailable.</p>
        <button
          type="button"
          onClick={() => navigate('/courses')}
          className="px-5 py-2.5 rounded-xl bg-[var(--red)] text-white text-sm font-semibold cursor-pointer"
        >
          Browse All Courses
        </button>
      </div>
    );
  }

  if (existingEnrollment) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16">
        <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-6 sm:p-8 text-center space-y-4">
          <div className="w-14 h-14 rounded-full bg-emerald-500/15 text-emerald-600 grid place-items-center mx-auto">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold">You Are Already Enrolled</h1>
          <p className="text-sm text-[var(--mute)]">
            “{product.title}” is already unlocked in your Student Dashboard.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate(`/dashboard?play=${product.id}`)}
              className="px-6 py-3 rounded-xl bg-[var(--red)] hover:bg-[var(--red-d)] text-white font-bold text-sm cursor-pointer"
            >
              Go to Dashboard →
            </button>
            <button
              type="button"
              onClick={() => navigate(`/course/${product.id}`)}
              className="px-5 py-3 rounded-xl border border-[var(--line)] text-sm font-semibold cursor-pointer"
            >
              Back to Program
            </button>
          </div>
        </div>
      </div>
    );
  }

  const finalAmount = Math.max(0, Math.round(product.price - discountAmt));

  const handleApplyCoupon = async () => {
    if (!couponInput.trim()) {
      setCouponMsg('Please enter a coupon code.');
      setDiscountAmt(0);
      setAppliedCoupon('');
      return;
    }
    const res = await validateCoupon(couponInput, product.id);
    if (res.valid && res.coupon) {
      const disc =
        res.coupon.type === 'pct'
          ? Math.round((product.price * res.coupon.val) / 100)
          : Math.min(product.price, res.coupon.val);
      setDiscountAmt(disc);
      setAppliedCoupon(res.coupon.code);
      setCouponMsg(
        res.coupon.type === 'pct'
          ? `${res.coupon.val}% discount applied!`
          : `${formatPrice(res.coupon.val)} discount applied!`
      );
    } else {
      setDiscountAmt(0);
      setAppliedCoupon('');
      setCouponMsg('Invalid, expired, or inapplicable coupon code.');
    }
  };

  const ensureAuthenticatedAccount = async (): Promise<User | null> => {
    const existing = auth.currentUser || user;
    if (existing) {
      if (!phone.trim()) {
        setAccountError('Please enter your phone number.');
        accountSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return null;
      }
      authUserRef.current = existing;
      return existing;
    }

    setAccountError(null);
    setDuplicateEmailDetected(false);

    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = phone.trim();

    if (authMode === 'register') {
      if (fullName.trim().length < 2) {
        setAccountError('Please enter your full name.');
        accountSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return null;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        setAccountError('Please enter a valid email address.');
        accountSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return null;
      }
      if (cleanPhone.length < 6) {
        setAccountError('Please enter a valid phone number (e.g. 017XXXXXXXX).');
        accountSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return null;
      }
      if (password.length < 8) {
        setAccountError('Password must be at least 8 characters long.');
        accountSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return null;
      }

      try {
        const created = await registerWithEmail({
          name: fullName,
          email: cleanEmail,
          password,
          phone: cleanPhone,
        });
        if (created) {
          authUserRef.current = created;
          return created;
        }
        return null;
      } catch (err) {
        const code = (err as { code?: string })?.code || '';
        const rawMsg = err instanceof Error ? err.message : '';
        const isDuplicate = code === 'auth/email-already-in-use' || rawMsg.includes('আগেই');
        setDuplicateEmailDetected(isDuplicate);
        if (isDuplicate) {
          setAccountError(
            `An account with "${cleanEmail}" already exists. Please log in with your password instead of creating a new account, or use Continue with Google.`
          );
        } else if (code === 'auth/invalid-email') {
          setAccountError('Please enter a valid email address.');
        } else if (code === 'auth/weak-password') {
          setAccountError('Password is too weak. Please use at least 8 characters.');
        } else if (code === 'auth/network-request-failed') {
          setAccountError('Network error. Please check your connection and try again.');
        } else {
          setAccountError('Could not create account. Please verify your details and try again.');
        }
        accountSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return null;
      }
    }

    // authMode === 'login'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || !password) {
      setAccountError('Please enter your email and password to sign in.');
      accountSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return null;
    }
    try {
      const signedIn = await loginWithEmail({ email: cleanEmail, password });
      if (signedIn) {
        authUserRef.current = signedIn;
        return signedIn;
      }
      return null;
    } catch {
      setAccountError(
        'Incorrect email or password. If you originally registered with Google, please click Continue with Google below.'
      );
      accountSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return null;
    }
  };

  const handleForgotPassword = async () => {
    setAccountError(null);
    setResetSentMsg(null);
    if (!email.trim()) {
      setAccountError('Enter your email address above to receive a password reset link.');
      return;
    }
    setLoading(true);
    try {
      await sendForgotPasswordEmail(email);
      setResetSentMsg(`Password reset link sent to ${email.trim()}.`);
    } catch {
      setAccountError('Could not send reset email. Please check the email address.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setAccountError(null);
    setDuplicateEmailDetected(false);
    setGoogleBusy(true);
    try {
      const signedIn = await loginWithGoogle();
      if (signedIn) {
        authUserRef.current = signedIn;
      }
    } finally {
      setGoogleBusy(false);
    }
  };

  const goToThankYou = (params: { orderId: string; amount: number; methodName: string; isManual: boolean }) => {
    navigate(
      `/thank-you?orderId=${encodeURIComponent(params.orderId)}&itemId=${encodeURIComponent(product.id)}&amount=${encodeURIComponent(String(params.amount))}&method=${encodeURIComponent(params.methodName)}&mode=${params.isManual ? 'manual' : 'online'}`
    );
  };

  const handleStartOnlinePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const activeUser = await ensureAuthenticatedAccount();
      if (!activeUser) return;

      const resolvedName = fullName.trim() || profile?.displayName || activeUser.displayName || 'Student';
      const resolvedEmail = (activeUser.email || email).trim().toLowerCase();
      const resolvedPhone = phone.trim() || profile?.phone || '01700000000';

      const resp = await fetch('/api/payments/create-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          itemId: product.id,
          itemTitle: product.title,
          amount: finalAmount,
          customerName: resolvedName,
          customerEmail: resolvedEmail,
          customerPhone: resolvedPhone,
          method,
          couponCode: appliedCoupon,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        showToast(data.error || 'Could not start payment session.');
        return;
      }

      if (data.mode === 'instant_free' && data.verified) {
        await completeOnlineEnrollment({
          product,
          amount: 0,
          couponCode: appliedCoupon,
          method,
          tranId: data.tranId,
          paymentToken: data.paymentToken,
          phone: resolvedPhone,
          authUser: activeUser,
          customerName: resolvedName,
        });
        goToThankYou({ orderId: data.tranId, amount: 0, methodName: method, isManual: false });
        return;
      }

      if (data.mode === 'redirect' && data.gatewayUrl) {
        window.location.assign(data.gatewayUrl);
        return;
      }

      if (data.mode === 'sandbox') {
        setSandboxSession({
          tranId: data.tranId,
          amount: data.amount,
          method: data.method,
          sessionToken: data.sessionToken,
        });
        setWalletOrCard(resolvedPhone || '01700000000');
        setStep('sandbox');
      }
    } catch {
      showToast('Failed to connect to the payment server.');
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
          sessionToken: sandboxSession.sessionToken,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        showToast(data.error || 'Payment verification failed.');
        return;
      }

      const activeUser = auth.currentUser || authUserRef.current || user || undefined;
      const resolvedName = fullName.trim() || profile?.displayName || activeUser?.displayName || 'Student';

      await completeOnlineEnrollment({
        product,
        amount: data.amount,
        couponCode: appliedCoupon,
        method: data.method,
        tranId: data.tranId,
        paymentToken: data.paymentToken,
        phone: phone.trim(),
        authUser: activeUser,
        customerName: resolvedName,
      });

      goToThankYou({
        orderId: data.tranId,
        amount: data.amount,
        methodName: data.method,
        isManual: false,
      });
    } catch {
      showToast('Could not complete payment. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualTrxId.trim()) {
      showToast('Please enter your Transaction ID.');
      return;
    }
    setLoading(true);
    try {
      const activeUser = await ensureAuthenticatedAccount();
      if (!activeUser) return;

      const resolvedName = fullName.trim() || profile?.displayName || activeUser.displayName || 'Student';
      const orderId = await submitManualEnrollment({
        product,
        amount: finalAmount,
        couponCode: appliedCoupon,
        method,
        trxId: manualTrxId,
        phone: phone.trim(),
        authUser: activeUser,
        customerName: resolvedName,
      });
      goToThankYou({
        orderId,
        amount: finalAmount,
        methodName: method,
        isManual: true,
      });
    } catch {
      showToast('Could not submit order. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const typeLabel =
    product.type === 'course'
      ? 'Recorded Course'
      : product.type === 'master'
        ? 'Masterclass'
        : product.type === 'ebook'
          ? 'Digital eBook'
          : 'Digital Template';

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <button
        type="button"
        onClick={() => navigate(`/course/${product.id}`)}
        className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[var(--mute)] hover:text-[var(--ink)] mb-5 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to program details</span>
      </button>

      <div className="mb-6">
        <span className="text-xs font-bold uppercase tracking-wider text-[var(--red)]">Express Checkout</span>
        <h1 className="text-2xl sm:text-3xl font-bold mt-1">Secure Enrollment & Checkout</h1>
        <p className="text-xs sm:text-sm text-[var(--mute)] mt-1">
          {user
            ? 'Your course or digital resource will unlock immediately in your Student Dashboard after payment.'
            : 'Fill in your details below — your student account will be created automatically and unlocked upon checkout.'}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Account Info + Payment Method */}
        <div className="lg:col-span-7 space-y-5">
          {/* Student Account Section */}
          <div
            ref={accountSectionRef}
            className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-[var(--red)]" />
                <h2 className="text-base sm:text-lg font-bold">1. Student Information</h2>
              </div>
              {user && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Signed In</span>
                </span>
              )}
            </div>

            {user ? (
              <div className="space-y-3.5">
                <div className="p-3.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-semibold text-sm truncate">
                      {profile?.displayName || user.displayName || 'Student'}
                    </div>
                    <div className="text-xs text-[var(--mute)] truncate">{user.email}</div>
                  </div>
                </div>

                <label className="block text-xs font-semibold space-y-1.5">
                  <span>Phone Number (for payment & support)</span>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-[var(--mute)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value);
                        setAccountError(null);
                      }}
                      placeholder="017XXXXXXXX"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-sm font-normal tabular-nums"
                    />
                  </div>
                </label>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[var(--bg)] border border-[var(--line)]">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      setAuthMode('register');
                      setAccountError(null);
                      setDuplicateEmailDetected(false);
                      setResetSentMsg(null);
                    }}
                    className={`py-2 px-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      authMode === 'register'
                        ? 'bg-[var(--card)] text-[var(--red)] border border-[var(--line)]'
                        : 'text-[var(--mute)] hover:text-[var(--ink)]'
                    }`}
                  >
                    New Student (Auto Account)
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      setAuthMode('login');
                      setAccountError(null);
                      setDuplicateEmailDetected(false);
                      setResetSentMsg(null);
                    }}
                    className={`py-2 px-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      authMode === 'login'
                        ? 'bg-[var(--card)] text-[var(--red)] border border-[var(--line)]'
                        : 'text-[var(--mute)] hover:text-[var(--ink)]'
                    }`}
                  >
                    Already Have an Account? Login
                  </button>
                </div>

                {authMode === 'register' && (
                  <p className="text-xs text-[var(--mute)] leading-relaxed">
                    Your account is created automatically on checkout using these details so you get instant dashboard access.
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {authMode === 'register' && (
                    <label className="block text-xs font-semibold space-y-1.5">
                      <span>Full Name *</span>
                      <div className="relative">
                        <UserIcon className="w-4 h-4 text-[var(--mute)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          required
                          maxLength={120}
                          value={fullName}
                          onChange={(e) => {
                            setFullName(e.target.value);
                            setAccountError(null);
                          }}
                          placeholder="Your full name"
                          className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-sm font-normal"
                        />
                      </div>
                    </label>
                  )}

                  <label className={`block text-xs font-semibold space-y-1.5 ${authMode === 'login' ? 'sm:col-span-2' : ''}`}>
                    <span>Email Address *</span>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-[var(--mute)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="email"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          setAccountError(null);
                          setDuplicateEmailDetected(false);
                        }}
                        placeholder="name@example.com"
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-sm font-normal"
                      />
                    </div>
                  </label>

                  <label className="block text-xs font-semibold space-y-1.5">
                    <span>Phone Number {authMode === 'register' ? '*' : ''}</span>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-[var(--mute)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="tel"
                        required={authMode === 'register'}
                        value={phone}
                        onChange={(e) => {
                          setPhone(e.target.value);
                          setAccountError(null);
                        }}
                        placeholder="017XXXXXXXX"
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-sm font-normal tabular-nums"
                      />
                    </div>
                  </label>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold">
                        {authMode === 'register' ? 'Create Password *' : 'Password *'}
                      </label>
                      {authMode === 'login' && (
                        <button
                          type="button"
                          onClick={handleForgotPassword}
                          disabled={loading}
                          className="text-[11px] font-semibold text-[var(--red)] hover:underline cursor-pointer"
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[var(--mute)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        ref={passwordInputRef}
                        type={showPwd ? 'text' : 'password'}
                        required
                        minLength={authMode === 'register' ? 8 : 1}
                        autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          setAccountError(null);
                        }}
                        placeholder={authMode === 'register' ? 'Minimum 8 characters' : 'Enter your password'}
                        className="w-full pl-9 pr-9 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-sm font-normal"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPwd((v) => !v)}
                        aria-label={showPwd ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--mute)] hover:text-[var(--ink)] cursor-pointer"
                      >
                        {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>

                {accountError && (
                  <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-[var(--red)] space-y-2.5">
                    <div className="flex items-start gap-2 font-medium leading-relaxed">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{accountError}</span>
                    </div>
                    {duplicateEmailDetected && (
                      <button
                        type="button"
                        onClick={() => {
                          setAuthMode('login');
                          setDuplicateEmailDetected(false);
                          setAccountError(null);
                          setTimeout(() => passwordInputRef.current?.focus(), 60);
                        }}
                        className="w-full sm:w-auto px-3.5 py-2 rounded-lg bg-[var(--red)] text-white font-semibold text-xs cursor-pointer"
                      >
                        Switch to Login with this email →
                      </button>
                    )}
                  </div>
                )}

                {resetSentMsg && (
                  <div className="flex items-start gap-2 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-700 dark:text-emerald-300 font-medium">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{resetSentMsg}</span>
                  </div>
                )}

                <div className="pt-1 flex items-center gap-3">
                  <div className="flex-1 h-px bg-[var(--line)]" />
                  <span className="text-[11px] text-[var(--mute)]">or quick sign in</span>
                  <div className="flex-1 h-px bg-[var(--line)]" />
                </div>

                <button
                  type="button"
                  disabled={googleBusy || loading}
                  onClick={handleGoogleLogin}
                  className="w-full py-2.5 px-4 rounded-xl bg-[var(--bg)] hover:border-[var(--red)] border border-[var(--line)] text-sm font-semibold flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#EA4335"
                      d="M12 10.2v3.9h5.4c-.2 1.2-1.4 3.6-5.4 3.6-3.2 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.1 14.6 2 12 2 6.5 2 2 6.5 2 12s4.5 10 10 10c5.8 0 9.6-4.1 9.6-9.8 0-.7-.1-1.2-.2-2H12z"
                    />
                  </svg>
                  <span>{googleBusy ? 'Signing in with Google...' : 'Continue with Google'}</span>
                </button>
              </div>
            )}

            {user && accountError && (
              <div className="flex items-start gap-2 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-[var(--red)] font-medium">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{accountError}</span>
              </div>
            )}
          </div>

          {/* Payment Card */}
          <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-[var(--red)]" />
              <h2 className="text-base sm:text-lg font-bold">2. Payment Method</h2>
            </div>

            {step === 'summary' && (
              <>
                <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[var(--bg)] border border-[var(--line)]">
                  <button
                    type="button"
                    onClick={() => setPayMode('online')}
                    className={`py-2.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      payMode === 'online' ? 'bg-[var(--red)] text-white' : 'text-[var(--ink)]'
                    }`}
                  >
                    <CreditCard className="w-3.5 h-3.5 shrink-0" />
                    <span>Online Payment</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPayMode('manual')}
                    className={`py-2.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      payMode === 'manual' ? 'bg-[var(--red)] text-white' : 'text-[var(--ink)]'
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5 shrink-0" />
                    <span>Manual TrxID</span>
                  </button>
                </div>

                {payMode === 'online' ? (
                  <form onSubmit={handleStartOnlinePayment} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-[var(--mute)] mb-2">
                        Choose a payment method
                      </label>
                      <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                        {(['bKash', 'Nagad', 'Rocket', 'Visa', 'Mastercard'] as const).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setMethod(m)}
                            className={`py-2.5 px-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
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

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-3.5 rounded-xl bg-[var(--red)] hover:bg-[var(--red-d)] text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                    >
                      <Lock className="w-4 h-4" />
                      <span>
                        {loading ? 'Processing...' : `Complete Payment & Enroll (${formatPrice(finalAmount)})`}
                      </span>
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleSubmitManual} className="space-y-4">
                    <div className="p-3.5 rounded-xl bg-[var(--soft)] border border-[var(--line)] text-xs leading-relaxed whitespace-pre-line">
                      {site.payinfo}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="block text-xs font-semibold space-y-1.5">
                        <span>Method</span>
                        <select
                          value={method}
                          onChange={(e) => setMethod(e.target.value as typeof method)}
                          className="w-full px-3 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-sm font-normal"
                        >
                          <option value="bKash">bKash</option>
                          <option value="Nagad">Nagad</option>
                          <option value="Rocket">Rocket</option>
                        </select>
                      </label>
                      <label className="block text-xs font-semibold space-y-1.5">
                        <span>Transaction ID (TrxID) *</span>
                        <input
                          type="text"
                          required
                          value={manualTrxId}
                          onChange={(e) => setManualTrxId(e.target.value)}
                          placeholder="e.g. BGH82K91LP"
                          className="w-full px-3 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-sm font-normal uppercase"
                        />
                      </label>
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-3.5 rounded-xl bg-[var(--red)] hover:bg-[var(--red-d)] text-white font-bold text-sm transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {loading ? 'Submitting order...' : `Confirm Order (${formatPrice(finalAmount)})`}
                    </button>
                  </form>
                )}
              </>
            )}

            {step === 'sandbox' && sandboxSession && (
              <form onSubmit={handleCompleteSandbox} className="space-y-4">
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
                  Sandbox Gateway: Enter your wallet/card number and use <strong className="font-mono-num">123456</strong> as the test OTP.
                </div>

                <label className="block text-xs font-semibold space-y-1.5">
                  <span>
                    {sandboxSession.method === 'Visa' || sandboxSession.method === 'Mastercard'
                      ? 'Card Number'
                      : `${sandboxSession.method} Account Number`}
                  </span>
                  <input
                    type="text"
                    required
                    value={walletOrCard}
                    onChange={(e) => setWalletOrCard(e.target.value)}
                    placeholder={
                      sandboxSession.method === 'Visa' || sandboxSession.method === 'Mastercard'
                        ? '4111 •••• •••• 1111'
                        : '017XXXXXXXX'
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-sm font-normal font-mono-num"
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
                    className="w-full px-3 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-sm font-normal font-mono-num tracking-widest"
                  />
                </label>

                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => setStep('summary')}
                    disabled={loading}
                    className="px-4 py-2.5 rounded-xl border border-[var(--line)] text-sm font-semibold cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {loading ? 'Verifying...' : 'Confirm Payment'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>

        {/* Right Column: Order Summary */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 bg-[var(--card)] border border-[var(--line)] rounded-2xl p-5 sm:p-6 space-y-5">
          <h2 className="text-base font-bold">Order Summary</h2>

          <div className="flex items-start gap-3.5 pb-4 border-b border-[var(--line)]">
            {product.img && (
              <img
                src={product.img}
                alt={product.title}
                referrerPolicy="no-referrer"
                className="w-20 h-14 rounded-xl object-cover border border-[var(--line)] shrink-0"
              />
            )}
            <div className="min-w-0">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--red)]">{typeLabel}</span>
              <h3 className="text-sm font-bold leading-snug line-clamp-2 mt-0.5">{product.title}</h3>
              <p className="text-xs text-[var(--mute)] mt-0.5 truncate">{product.who}</p>
            </div>
          </div>

          <div className="space-y-2.5 text-sm">
            <div className="flex justify-between">
              <span className="text-[var(--mute)]">Price</span>
              <span className="font-semibold tabular-nums">{formatPrice(product.price)}</span>
            </div>
            {discountAmt > 0 && (
              <div className="flex justify-between text-emerald-600">
                <span>Coupon Discount ({appliedCoupon})</span>
                <span className="font-semibold tabular-nums">-{formatPrice(discountAmt)}</span>
              </div>
            )}
            <div className="pt-2.5 border-t border-[var(--line)] flex justify-between items-baseline">
              <span className="font-bold">Total Payable</span>
              <span className="font-display font-bold text-2xl text-[var(--red)] tabular-nums">
                {formatPrice(finalAmount)}
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex gap-2">
              <div className="relative flex-1 min-w-0">
                <Tag className="w-3.5 h-3.5 text-[var(--mute)] absolute left-3 top-3" />
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="Promo / Coupon code (e.g. LEARNBIZ20)"
                  className="w-full min-w-0 pl-8 pr-3 py-2 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-xs uppercase"
                />
              </div>
              <button
                type="button"
                onClick={handleApplyCoupon}
                className="px-4 py-2 rounded-xl border border-[var(--line)] hover:border-[var(--red)] text-xs font-semibold cursor-pointer shrink-0"
              >
                Apply
              </button>
            </div>
            {couponMsg && (
              <p className={`text-xs ${appliedCoupon ? 'text-emerald-600' : 'text-[var(--red)]'}`}>{couponMsg}</p>
            )}
          </div>

          <ul className="pt-3 border-t border-[var(--line)] space-y-2 text-xs text-[var(--mute)]">
            <li className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>100% secure & verified checkout</span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Instant access to your Student Dashboard upon payment</span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
};
