import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Save,
  ShieldCheck,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { useApp } from '../context/AppContext';

async function compressAvatarFile(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('ছবিটি লোড করা যায়নি।'));
      el.src = objectUrl;
    });

    const size = 180;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('ছবি প্রসেস করা যায়নি।');

    const minDim = Math.min(img.width, img.height);
    const sx = (img.width - minDim) / 2;
    const sy = (img.height - minDim) / 2;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);

    let dataUrl = canvas.toDataURL('image/jpeg', 0.84);
    if (dataUrl.length > 45000) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.65);
    }
    if (dataUrl.length > 47500) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.45);
    }
    if (dataUrl.length > 48000) {
      throw new Error('ছবিটির ফাইল সাইজ অনেক বড়। অনুগ্রহ করে ছোট ছবি নির্বাচন করুন।');
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export const ProfileSettingsPanel: React.FC = () => {
  const {
    user,
    profile,
    hasPasswordProvider,
    updateUserProfile,
    changeUserPassword,
    sendResetPasswordEmail,
  } = useApp();

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const initialName = profile?.displayName || user?.displayName || '';
  const initialPhoto = profile?.photoURL ?? user?.photoURL ?? '';

  const [displayName, setDisplayName] = useState(initialName);
  const [photoURL, setPhotoURL] = useState(initialPhoto);
  const [imgBroken, setImgBroken] = useState(false);
  const [profileBusy, setProfileBusy] = useState(false);
  const [photoProcessing, setPhotoProcessing] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPwd, setShowCurrentPwd] = useState(false);
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [showConfirmPwd, setShowConfirmPwd] = useState(false);
  const [pwdBusy, setPwdBusy] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [pwdError, setPwdError] = useState<string | null>(null);
  const [pwdSuccess, setPwdSuccess] = useState<string | null>(null);

  useEffect(() => {
    setDisplayName(profile?.displayName || user?.displayName || '');
    setPhotoURL(profile?.photoURL ?? user?.photoURL ?? '');
  }, [profile?.displayName, profile?.photoURL, user?.displayName, user?.photoURL]);

  useEffect(() => {
    setImgBroken(false);
  }, [photoURL]);

  const passwordStrength = useMemo(() => {
    if (!newPassword) return { label: '', score: 0, color: '' };
    let score = 0;
    if (newPassword.length >= 8) score++;
    if (/[A-Z]/.test(newPassword) && /[a-z]/.test(newPassword)) score++;
    if (/\d/.test(newPassword)) score++;
    if (/[^A-Za-z0-9]/.test(newPassword)) score++;
    if (score <= 1) return { label: 'দুর্বল', score: 1, color: 'bg-[var(--red)]' };
    if (score <= 2) return { label: 'মাঝারি', score: 2, color: 'bg-amber-500' };
    return { label: 'শক্তিশালী', score: 3, color: 'bg-emerald-600' };
  }, [newPassword]);

  if (!user) return null;

  const isUploadedDataImage = photoURL.startsWith('data:image/');
  const hasAvatar = Boolean(photoURL && !imgBroken);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setProfileError('অনুগ্রহ করে সঠিক ইমেজ ফাইল (JPG, PNG, WebP) নির্বাচন করুন।');
      return;
    }

    setProfileError(null);
    setProfileSuccess(null);
    setPhotoProcessing(true);
    try {
      const compressed = await compressAvatarFile(file);
      setPhotoURL(compressed);
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'ছবি প্রসেস করতে সমস্যা হয়েছে।');
    } finally {
      setPhotoProcessing(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    setProfileSuccess(null);

    const trimmedName = displayName.trim();
    const trimmedPhoto = photoURL.trim();

    if (trimmedName.length < 1 || trimmedName.length > 120) {
      setProfileError('ডিসপ্লে নাম অবশ্যই ১ থেকে ১২০ অক্ষরের মধ্যে হতে হবে।');
      return;
    }

    if (
      trimmedPhoto &&
      !/^https?:\/\//i.test(trimmedPhoto) &&
      !/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmedPhoto)
    ) {
      setProfileError('অনুগ্রহ করে সঠিক https:// ইমেজ লিংক দিন অথবা আপনার ডিভাইস থেকে ছবি আপলোড করুন।');
      return;
    }

    setProfileBusy(true);
    try {
      await updateUserProfile({ displayName: trimmedName, photoURL: trimmedPhoto });
      setProfileSuccess('আপনার প্রোফাইল তথ্য সফলভাবে সংরক্ষিত হয়েছে।');
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'প্রোফাইল আপডেট করা যায়নি।');
    } finally {
      setProfileBusy(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError(null);
    setPwdSuccess(null);

    if (hasPasswordProvider && !currentPassword) {
      setPwdError('আপনার বর্তমান পাসওয়ার্ডটি লিখুন।');
      return;
    }
    if (newPassword.length < 8) {
      setPwdError('নতুন পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwdError('নতুন পাসওয়ার্ড এবং কনফার্ম পাসওয়ার্ড মিলছে না।');
      return;
    }

    setPwdBusy(true);
    try {
      await changeUserPassword({
        currentPassword: hasPasswordProvider ? currentPassword : '',
        newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwdSuccess(
        hasPasswordProvider
          ? 'আপনার পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে।'
          : 'আপনার অ্যাকাউন্টে পাসওয়ার্ড সফলভাবে যুক্ত হয়েছে।'
      );
    } catch (err) {
      setPwdError(err instanceof Error ? err.message : 'পাসওয়ার্ড আপডেট করা যায়নি।');
    } finally {
      setPwdBusy(false);
    }
  };

  const handleSendResetEmail = async () => {
    setPwdError(null);
    setPwdSuccess(null);
    setResetBusy(true);
    try {
      await sendResetPasswordEmail();
      setPwdSuccess(`পাসওয়ার্ড রিসেট লিংক ${user.email}-এ পাঠানো হয়েছে।`);
    } catch (err) {
      setPwdError(err instanceof Error ? err.message : 'রিসেট লিংক পাঠানো যায়নি।');
    } finally {
      setResetBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
      {/* Card 1: Profile Information */}
      <form
        onSubmit={handleSaveProfile}
        className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-5 sm:p-6 space-y-5"
      >
        <div className="flex items-start gap-3 border-b border-[var(--line)] pb-4">
          <div className="w-10 h-10 rounded-xl bg-[var(--soft)] text-[var(--red)] grid place-items-center shrink-0">
            <UserIcon className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-[var(--ink)]">প্রোফাইল তথ্য</h2>
            <p className="text-xs sm:text-sm text-[var(--mute)]">
              আপনার ডিসপ্লে নাম এবং প্রোফাইল ছবি কাস্টমাইজ করুন
            </p>
          </div>
        </div>

        {/* Avatar Preview & Upload */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 rounded-xl bg-[var(--bg)] border border-[var(--line)]">
          <div className="relative w-20 h-20 rounded-full overflow-hidden border-2 border-[var(--line)] shrink-0 bg-[var(--red)] text-white grid place-items-center font-display font-bold text-2xl">
            {hasAvatar ? (
              <img
                src={photoURL}
                alt={displayName || 'Profile'}
                referrerPolicy="no-referrer"
                onError={() => setImgBroken(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <span>{(displayName || user.email || 'S').charAt(0).toUpperCase()}</span>
            )}
          </div>

          <div className="space-y-2.5 flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                disabled={photoProcessing || profileBusy}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--card)] border border-[var(--line)] hover:border-[var(--red)] text-xs font-semibold text-[var(--ink)] transition-colors cursor-pointer disabled:opacity-60"
              >
                <Camera className="w-3.5 h-3.5 text-[var(--red)]" />
                <span>{photoProcessing ? 'প্রসেস হচ্ছে...' : 'ছবি আপলোড করুন'}</span>
              </button>

              {photoURL && (
                <button
                  type="button"
                  disabled={profileBusy}
                  onClick={() => {
                    setPhotoURL('');
                    setProfileError(null);
                    setProfileSuccess(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--line)] hover:border-[var(--red)] text-xs font-semibold text-[var(--red)] transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>ছবি মুছুন</span>
                </button>
              )}
            </div>
            <p className="text-[11px] text-[var(--mute)]">
              JPG, PNG বা WebP ফরম্যাট সাপোর্টেড (অটো-ক্রপ ১৮০×১৮০ পিক্সেল)।
            </p>
          </div>
        </div>

        {/* Display Name */}
        <div className="space-y-1.5">
          <label htmlFor="profile-display-name" className="block text-xs font-semibold text-[var(--ink)]">
            ডিসপ্লে নাম <span className="text-[var(--red)]">*</span>
          </label>
          <input
            id="profile-display-name"
            type="text"
            value={displayName}
            onChange={(e) => {
              setDisplayName(e.target.value);
              setProfileError(null);
              setProfileSuccess(null);
            }}
            maxLength={120}
            required
            placeholder="আপনার পূর্ণ নাম লিখুন"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] focus:border-[var(--red)] outline-none text-sm text-[var(--ink)] transition-colors"
          />
        </div>

        {/* Email (Read-only) */}
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-[var(--ink)]">ইমেইল অ্যাড্রেস</label>
          <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[var(--bg)]/70 border border-[var(--line)] text-sm text-[var(--mute)]">
            <span className="flex items-center gap-2 truncate">
              <Mail className="w-4 h-4 shrink-0" />
              <span className="truncate">{user.email}</span>
            </span>
            <span className="text-[11px] font-semibold text-emerald-600 shrink-0">Verified</span>
          </div>
        </div>

        {/* Photo URL input (for external HTTPS avatars) */}
        <div className="space-y-1.5">
          <label htmlFor="profile-photo-url" className="block text-xs font-semibold text-[var(--ink)]">
            প্রোফাইল ছবির লিংক (ঐচ্ছিক HTTPS URL)
          </label>
          {isUploadedDataImage ? (
            <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-xs text-[var(--ink)]">
              <span className="font-medium truncate">ডিভাইস থেকে আপলোড করা ছবি সংযুক্ত রয়েছে</span>
              <button
                type="button"
                onClick={() => setPhotoURL('')}
                className="text-[var(--red)] font-semibold hover:underline shrink-0 cursor-pointer"
              >
                লিংক ব্যবহার করুন
              </button>
            </div>
          ) : (
            <input
              id="profile-photo-url"
              type="url"
              value={photoURL}
              onChange={(e) => {
                setPhotoURL(e.target.value);
                setProfileError(null);
                setProfileSuccess(null);
              }}
              maxLength={2000}
              placeholder="https://example.com/your-photo.jpg"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] focus:border-[var(--red)] outline-none text-sm text-[var(--ink)] transition-colors"
            />
          )}
        </div>

        {profileError && (
          <div className="flex items-start gap-2 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-[var(--red)] font-medium">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{profileError}</span>
          </div>
        )}

        {profileSuccess && (
          <div className="flex items-start gap-2 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-700 dark:text-emerald-300 font-medium">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{profileSuccess}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={profileBusy || photoProcessing}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--red)] hover:bg-[var(--red-d)] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
        >
          <Save className="w-4 h-4" />
          <span>{profileBusy ? 'সংরক্ষণ হচ্ছে...' : 'পরিবর্তন সেভ করুন'}</span>
        </button>
      </form>

      {/* Card 2: Security & Password */}
      <form
        onSubmit={handlePasswordSubmit}
        className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-5 sm:p-6 space-y-5"
      >
        <div className="flex items-start gap-3 border-b border-[var(--line)] pb-4">
          <div className="w-10 h-10 rounded-xl bg-[var(--soft)] text-[var(--red)] grid place-items-center shrink-0">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-[var(--ink)]">পাসওয়ার্ড পরিবর্তন</h2>
            <p className="text-xs sm:text-sm text-[var(--mute)]">
              {hasPasswordProvider
                ? 'আপনার বর্তমান পাসওয়ার্ড যাচাই করে নতুন পাসওয়ার্ড সেট করুন'
                : 'গুগল অ্যাকাউন্টের পাশাপাশি ইমেইল-পাসওয়ার্ড নিরাপত্তা সেট করুন'}
            </p>
          </div>
        </div>

        <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-xs text-[var(--mute)] leading-relaxed">
          <ShieldCheck className="w-4 h-4 text-[var(--red)] shrink-0 mt-0.5" />
          <span>
            {hasPasswordProvider
              ? 'নিরাপত্তার স্বার্থে পাসওয়ার্ড পরিবর্তনের আগে আপনার বর্তমান পাসওয়ার্ড যাচাই করা হবে।'
              : 'আপনি Google দিয়ে সাইন ইন করেছেন। প্রথমবার পাসওয়ার্ড সেট করার সময় নিরাপত্তার জন্য Google অ্যাকাউন্ট পুনরায় যাচাই করা হতে পারে।'}
          </span>
        </div>

        {hasPasswordProvider && (
          <div className="space-y-1.5">
            <label htmlFor="current-password" className="block text-xs font-semibold text-[var(--ink)]">
              বর্তমান পাসওয়ার্ড <span className="text-[var(--red)]">*</span>
            </label>
            <div className="relative">
              <input
                id="current-password"
                type={showCurrentPwd ? 'text' : 'password'}
                value={currentPassword}
                onChange={(e) => {
                  setCurrentPassword(e.target.value);
                  setPwdError(null);
                  setPwdSuccess(null);
                }}
                autoComplete="current-password"
                required
                placeholder="আপনার বর্তমান পাসওয়ার্ড লিখুন"
                className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] focus:border-[var(--red)] outline-none text-sm text-[var(--ink)] transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowCurrentPwd((v) => !v)}
                aria-label={showCurrentPwd ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--mute)] hover:text-[var(--ink)] cursor-pointer"
              >
                {showCurrentPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
        )}

        <div className="space-y-1.5">
          <label htmlFor="new-password" className="block text-xs font-semibold text-[var(--ink)]">
            নতুন পাসওয়ার্ড <span className="text-[var(--red)]">*</span>
          </label>
          <div className="relative">
            <input
              id="new-password"
              type={showNewPwd ? 'text' : 'password'}
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value);
                setPwdError(null);
                setPwdSuccess(null);
              }}
              autoComplete="new-password"
              minLength={8}
              maxLength={128}
              required
              placeholder="কমপক্ষে ৮ অক্ষরের পাসওয়ার্ড দিন"
              className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] focus:border-[var(--red)] outline-none text-sm text-[var(--ink)] transition-colors"
            />
            <button
              type="button"
              onClick={() => setShowNewPwd((v) => !v)}
              aria-label={showNewPwd ? 'Hide password' : 'Show password'}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--mute)] hover:text-[var(--ink)] cursor-pointer"
            >
              {showNewPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          {newPassword && (
            <div className="pt-1 space-y-1">
              <div className="grid grid-cols-3 gap-1.5">
                {[1, 2, 3].map((step) => (
                  <div
                    key={step}
                    className={`h-1.5 rounded-full transition-colors ${
                      passwordStrength.score >= step ? passwordStrength.color : 'bg-[var(--line)]'
                    }`}
                  />
                ))}
              </div>
              <div className="flex justify-between text-[11px] text-[var(--mute)]">
                <span>পাসওয়ার্ডের মান: {passwordStrength.label}</span>
                <span>{newPassword.length}/8+ অক্ষর</span>
              </div>
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="confirm-password" className="block text-xs font-semibold text-[var(--ink)]">
            নতুন পাসওয়ার্ড নিশ্চিত করুন <span className="text-[var(--red)]">*</span>
          </label>
          <div className="relative">
            <input
              id="confirm-password"
              type={showConfirmPwd ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                setPwdError(null);
                setPwdSuccess(null);
              }}
              autoComplete="new-password"
              minLength={8}
              maxLength={128}
              required
              placeholder="নতুন পাসওয়ার্ডটি আবার লিখুন"
              className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] focus:border-[var(--red)] outline-none text-sm text-[var(--ink)] transition-colors"
            />
            <button
              type="button"
              onClick={() => setShowConfirmPwd((v) => !v)}
              aria-label={showConfirmPwd ? 'Hide password' : 'Show password'}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--mute)] hover:text-[var(--ink)] cursor-pointer"
            >
              {showConfirmPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          {confirmPassword && confirmPassword !== newPassword && (
            <p className="text-[11px] text-[var(--red)] font-medium">পাসওয়ার্ড দুটি মিলছে না</p>
          )}
        </div>

        {pwdError && (
          <div className="flex items-start gap-2 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-[var(--red)] font-medium">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{pwdError}</span>
          </div>
        )}

        {pwdSuccess && (
          <div className="flex items-start gap-2 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-700 dark:text-emerald-300 font-medium">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{pwdSuccess}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="submit"
            disabled={pwdBusy}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--red)] hover:bg-[var(--red-d)] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
          >
            <Lock className="w-4 h-4" />
            <span>
              {pwdBusy
                ? 'আপডেট হচ্ছে...'
                : hasPasswordProvider
                  ? 'পাসওয়ার্ড পরিবর্তন করুন'
                  : 'পাসওয়ার্ড সেট করুন'}
            </span>
          </button>

          <button
            type="button"
            disabled={resetBusy || pwdBusy}
            onClick={handleSendResetEmail}
            className="text-xs font-semibold text-[var(--mute)] hover:text-[var(--red)] underline underline-offset-4 cursor-pointer disabled:opacity-60"
          >
            {resetBusy ? 'ইমেইল পাঠানো হচ্ছে...' : 'ইমেইলে রিসেট লিংক পাঠান'}
          </button>
        </div>
      </form>
    </div>
  );
};
