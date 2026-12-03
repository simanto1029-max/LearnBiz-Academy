import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Circle,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FileText,
  LogOut,
  PlayCircle,
  Receipt,
  Settings,
  ShieldCheck,
  Star,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CourseLesson, Enrollment, Order, Product } from '../types';
import { getDigitalFileUrls } from '../utils/media';
import { VideoPlayer } from './VideoPlayer';
import { ProfileSettingsPanel } from './ProfileSettingsPanel';

interface StudentDashboardProps {
  initialTab?: 'learning' | 'orders' | 'reviews' | 'profile';
  initialPlayId?: string;
}

export const StudentDashboard: React.FC<StudentDashboardProps> = ({ initialTab = 'learning', initialPlayId }) => {
  const {
    user,
    profile,
    isAdmin,
    products,
    enrollments,
    orders,
    reviews,
    site,
    formatPrice,
    toggleLessonComplete,
    navigate,
    loginWithGoogle,
    logout,
    showToast,
  } = useApp();

  const [tab, setTab] = useState<'learning' | 'orders' | 'reviews' | 'profile'>(initialTab);
  const [activeCourseId, setActiveCourseId] = useState<string | null>(initialPlayId || null);
  const [activeLesson, setActiveLesson] = useState<CourseLesson | null>(null);
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);
  const [showPdfReader, setShowPdfReader] = useState(false);
  const [headerImgBroken, setHeaderImgBroken] = useState(false);

  const headerPhotoUrl = profile?.photoURL ?? user?.photoURL ?? '';
  const headerDisplayName = profile?.displayName || user?.displayName || 'Student';

  useEffect(() => {
    setHeaderImgBroken(false);
  }, [headerPhotoUrl]);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (initialPlayId) {
      setActiveCourseId(initialPlayId);
    }
  }, [initialPlayId]);

  const myEnrollments = useMemo(
    () => (user ? enrollments.filter((e) => e.userId === user.uid && e.status === 'active') : []),
    [user, enrollments]
  );

  const myOrders = useMemo(
    () => (user ? orders.filter((o) => o.userId === user.uid).sort((a, b) => b.createdAtMs - a.createdAtMs) : []),
    [user, orders]
  );

  const myReviews = useMemo(
    () => (user ? reviews.filter((r) => r.userId === user.uid) : []),
    [user, reviews]
  );

  const totalCompletedLessons = useMemo(
    () => myEnrollments.reduce((acc, e) => acc + e.completedLessons.length, 0),
    [myEnrollments]
  );

  const pendingCount = myOrders.filter((o) => o.status === 'pending').length;

  const activePair = useMemo(() => {
    if (!activeCourseId) return null;
    const enr = myEnrollments.find((e) => e.itemId === activeCourseId);
    const prod = products.find((p) => p.id === activeCourseId);
    if (!enr || !prod) return null;
    return { enr, prod };
  }, [activeCourseId, myEnrollments, products]);

  // Select first lesson automatically when opening course player
  useEffect(() => {
    if (!activePair) {
      setActiveLesson(null);
      return;
    }
    const allLessons = activePair.prod.modules.flatMap((m) => m.lessons);
    if (allLessons.length > 0 && (!activeLesson || !allLessons.some((l) => l.id === activeLesson.id))) {
      const nextUnfinished = allLessons.find((l) => !activePair.enr.completedLessons.includes(l.id)) || allLessons[0];
      setActiveLesson(nextUnfinished);
    }
  }, [activePair, activeLesson]);

  if (!user) {
    return (
      <div className="max-w-[1360px] mx-auto px-4 md:px-7 py-20">
        <div className="max-w-md mx-auto bg-[var(--card)] border border-[var(--line)] rounded-2xl p-8 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[var(--soft)] text-[var(--red)] grid place-items-center">
            <BookOpen className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-bold">স্টুডেন্ট ড্যাশবোর্ড</h1>
          <p className="text-sm text-[var(--mute)]">
            আপনার এনরোল করা কোর্স, প্রোগ্রেস ট্র্যাকার এবং পেমেন্ট রসিদ দেখতে গুগল অ্যাকাউন্ট দিয়ে লগইন করুন।
          </p>
          <button
            type="button"
            onClick={loginWithGoogle}
            className="w-full py-3 rounded-xl bg-[var(--red)] hover:bg-[var(--red-d)] text-white font-semibold text-sm cursor-pointer"
          >
            Google দিয়ে লগইন করুন
          </button>
        </div>
      </div>
    );
  }

  const handleDownloadResource = (prod: Product) => {
    const fileInfo = getDigitalFileUrls(prod.fileUrl);
    if (fileInfo.downloadUrl) {
      const a = document.createElement('a');
      a.href = fileInfo.downloadUrl;
      if (fileInfo.isDataUrl) {
        a.download = prod.fileName || `${prod.title}.pdf`;
      } else {
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
      }
      a.click();
      showToast('ফাইল ডাউনলোড শুরু হয়েছে');
      return;
    }

    const blob = new Blob(
      [
        `LearnBiz Academy Resource\nTitle: ${prod.title}\nAuthor: ${prod.who}\n\nSummary:\n${prod.desc}\n\nKey Takeaways:\n${prod.outcomes.map((o, idx) => `${idx + 1}. ${o}`).join('\n')}\n`,
      ],
      { type: 'text/plain;charset=utf-8' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${prod.title.replace(/\s+/g, '-')}-Guide.txt`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('রিসোর্স ফাইল ডাউনলোড শুরু হয়েছে');
  };

  const renderPlayer = (enr: Enrollment, prod: Product) => {
    const allLessons = prod.modules.flatMap((m) => m.lessons);
    const totalCount = allLessons.length;
    const isCompleted = activeLesson ? enr.completedLessons.includes(activeLesson.id) : false;
    const digitalUrls = getDigitalFileUrls(prod.fileUrl);
    const lessonResource = getDigitalFileUrls(activeLesson?.resourceUrl);

    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <button
              type="button"
              onClick={() => {
                setActiveCourseId(null);
                setShowPdfReader(false);
                navigate('#dashboard');
              }}
              className="text-xs font-semibold text-[var(--red)] hover:underline cursor-pointer mb-1"
            >
              ← আমার কোর্সগুলোতে ফিরে যান
            </button>
            <h2 className="text-2xl font-bold text-[var(--ink)]">{prod.title}</h2>
          </div>

          <div className="flex items-center gap-3">
            {(prod.type === 'course' || prod.type === 'master') && (
              <div className="text-right">
                <div className="text-xs text-[var(--mute)]">সম্পন্ন হয়েছে</div>
                <div className="font-display font-bold text-lg text-[var(--red)] tabular-nums">
                  {enr.progressPct}% ({enr.completedLessons.length}/{totalCount})
                </div>
              </div>
            )}
            {enr.progressPct >= 100 && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
                <Award className="w-4 h-4" /> কোর্স সম্পন্ন!
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1.5fr_1fr] gap-6 items-start">
          {/* Main Lesson / Digital Reader Stage */}
          <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl overflow-hidden">
            {prod.type === 'course' || prod.type === 'master' ? (
              <>
                <VideoPlayer
                  videoUrl={activeLesson?.videoUrl}
                  title={activeLesson?.title || prod.title}
                  summary={activeLesson?.summary || prod.desc}
                  duration={activeLesson?.duration}
                  courseTitle={prod.title}
                  progressPct={enr.progressPct}
                />

                {activeLesson && (
                  <div className="p-5 flex items-center justify-between flex-wrap gap-3 border-t border-[var(--line)]">
                    <div>
                      <div className="font-semibold text-[var(--ink)]">{activeLesson.title}</div>
                      <div className="text-xs text-[var(--mute)] tabular-nums">
                        {activeLesson.duration || 15} মিনিট
                        {activeLesson.videoUrl ? ' · HD রেকর্ডেড ভিডিও' : ''}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      {lessonResource.downloadUrl && (
                        <a
                          href={lessonResource.downloadUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[var(--line)] hover:border-[var(--red)] text-xs font-semibold text-[var(--ink)]"
                        >
                          <Download className="w-3.5 h-3.5 text-[var(--red)]" />
                          <span>লেসন PDF</span>
                        </a>
                      )}

                      {digitalUrls.downloadUrl && (
                        <button
                          type="button"
                          onClick={() => handleDownloadResource(prod)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[var(--line)] hover:border-[var(--red)] text-xs font-semibold text-[var(--ink)] cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5 text-[var(--red)]" />
                          <span>কোর্স রিসোর্স</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => toggleLessonComplete(enr, activeLesson.id, totalCount)}
                        className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                          isCompleted
                            ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                            : 'bg-[var(--red)] text-white hover:bg-[var(--red-d)]'
                        }`}
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>{isCompleted ? 'সম্পন্ন হয়েছে (আনমার্ক করুন)' : 'লেসন সম্পন্ন চিহ্নিত করুন'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="p-6 sm:p-8 space-y-5">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-xl bg-[var(--soft)] text-[var(--red)] grid place-items-center shrink-0">
                    <FileText className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold">{prod.title}</h3>
                    <p className="text-sm text-[var(--mute)] mt-1">{prod.desc}</p>
                    {prod.fileName && (
                      <div className="text-xs font-mono-num text-[var(--red)] mt-1.5">{prod.fileName}</div>
                    )}
                  </div>
                </div>

                {prod.outcomes.length > 0 && (
                  <div className="p-4 rounded-xl bg-[var(--bg)] border border-[var(--line)] space-y-2">
                    <div className="font-semibold text-sm">প্রধান বিষয়সমূহ:</div>
                    <ul className="space-y-1.5 text-sm text-[var(--mute)]">
                      {prod.outcomes.map((o, idx) => (
                        <li key={idx}>• {o}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => handleDownloadResource(prod)}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[var(--red)] hover:bg-[var(--red-d)] text-white font-semibold text-sm cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>ফাইল ডাউনলোড করুন ({prod.size || 'PDF / ZIP'})</span>
                  </button>

                  {digitalUrls.previewUrl && (
                    <button
                      type="button"
                      onClick={() => setShowPdfReader((v) => !v)}
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-[var(--line)] hover:border-[var(--red)] text-[var(--ink)] font-semibold text-sm cursor-pointer"
                    >
                      <Eye className="w-4 h-4 text-[var(--red)]" />
                      <span>{showPdfReader ? 'রিডার বন্ধ করুন' : 'অনলাইনে পড়ুন'}</span>
                    </button>
                  )}

                  {digitalUrls.previewUrl && !digitalUrls.isDataUrl && (
                    <a
                      href={digitalUrls.previewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-4 py-3 rounded-xl border border-[var(--line)] text-sm font-medium text-[var(--ink)]"
                    >
                      <ExternalLink className="w-4 h-4" />
                      <span>নতুন ট্যাবে খুলুন</span>
                    </a>
                  )}
                </div>

                {showPdfReader && digitalUrls.previewUrl && (
                  <div className="rounded-xl overflow-hidden border border-[var(--line)] bg-neutral-100 dark:bg-neutral-900 h-[380px] sm:h-[540px]">
                    <iframe
                      src={digitalUrls.previewUrl}
                      title={prod.title}
                      className="w-full h-full border-0"
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Playlist / Curriculum Sidebar */}
          {prod.modules.length > 0 && (
            <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-4 space-y-4 max-h-[560px] overflow-y-auto">
              <h4 className="font-bold text-base px-1">কোর্স লেসন তালিকা</h4>
              {prod.modules.map((mod, mIdx) => (
                <div key={mIdx} className="space-y-1.5">
                  <div className="text-xs font-bold uppercase tracking-wider text-[var(--mute)] px-1">
                    {mod.title}
                  </div>
                  {mod.lessons.map((lesson) => {
                    const done = enr.completedLessons.includes(lesson.id);
                    const current = activeLesson?.id === lesson.id;
                    return (
                      <button
                        key={lesson.id}
                        type="button"
                        onClick={() => setActiveLesson(lesson)}
                        className={`w-full text-left px-3 py-2.5 rounded-xl flex items-center justify-between gap-2 text-sm transition-colors cursor-pointer ${
                          current
                            ? 'bg-[var(--soft)] text-[var(--red)] font-semibold'
                            : 'hover:bg-[var(--bg)] text-[var(--ink)]'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          {done ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          ) : (
                            <Circle className="w-4 h-4 text-[var(--mute)] shrink-0" />
                          )}
                          <span className="truncate">{lesson.title}</span>
                        </span>
                        <span className="text-xs text-[var(--mute)] tabular-nums shrink-0">{lesson.duration}m</span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-[1360px] mx-auto px-4 md:px-7 py-8 md:py-12 space-y-8">
      {/* Header Banner */}
      <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
          {headerPhotoUrl && !headerImgBroken ? (
            <img
              src={headerPhotoUrl}
              alt={headerDisplayName}
              referrerPolicy="no-referrer"
              onError={() => setHeaderImgBroken(true)}
              className="w-12 h-12 sm:w-14 sm:h-14 rounded-full object-cover border border-[var(--line)] shrink-0"
            />
          ) : (
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-[var(--red)] text-white grid place-items-center font-display font-bold text-xl shrink-0">
              {headerDisplayName.charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-bold text-[var(--ink)] truncate">
                স্বাগতম, {headerDisplayName}
              </h1>
              <span className="text-xs font-semibold text-[var(--red)]">
                · {isAdmin ? 'Administrator' : 'Student Account'}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[var(--mute)] truncate">{user.email}</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {isAdmin && (
            <button
              type="button"
              onClick={() => navigate('#admin')}
              className="lb-press inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1c1b1a] text-white text-sm font-semibold hover:opacity-90 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4 text-[var(--red)]" />
              <span>Admin Panel</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setActiveCourseId(null);
              setTab('profile');
            }}
            className={`lb-press inline-flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-medium cursor-pointer ${
              tab === 'profile' && !activePair
                ? 'border-[var(--red)] bg-[var(--soft)] text-[var(--red)]'
                : 'border-[var(--line)] text-[var(--ink)] hover:border-[var(--red)]'
            }`}
          >
            <Settings className="w-4 h-4" />
            <span>Profile Settings</span>
          </button>
          <button
            type="button"
            onClick={logout}
            className="lb-press inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[var(--line)] text-sm font-medium text-[var(--ink)] hover:border-[var(--red)] cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Logout</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      {!activePair && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'এনরোল করা প্রোগ্রাম', val: myEnrollments.length },
            { label: 'সম্পন্ন লেসন', val: totalCompletedLessons },
            { label: 'সফল পেমেন্ট', val: myOrders.filter((o) => o.status === 'paid').length },
            { label: 'অপেক্ষমাণ অর্ডার', val: pendingCount },
          ].map((k) => (
            <div key={k.label} className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-5 transition-transform duration-200 hover:-translate-y-0.5">
              <div className="text-xs text-[var(--mute)]">{k.label}</div>
              <div className="font-display font-bold text-2xl md:text-3xl text-[var(--ink)] mt-1 tabular-nums">
                {k.val}
              </div>
            </div>
          ))}
        </div>
      )}

      {activePair ? (
        renderPlayer(activePair.enr, activePair.prod)
      ) : (
        <>
          {/* Dashboard Tabs */}
          <div className="flex flex-wrap gap-2 border-b border-[var(--line)] pb-3">
            {[
              { key: 'learning' as const, label: `আমার কোর্স ও রিসোর্স (${myEnrollments.length})` },
              { key: 'orders' as const, label: `অর্ডার ও পেমেন্ট হিস্ট্রি (${myOrders.length})` },
              { key: 'reviews' as const, label: `আমার রিভিউ (${myReviews.length})` },
              { key: 'profile' as const, label: 'প্রোফাইল সেটিংস' },
            ].map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`lb-press px-4 py-2 rounded-xl text-sm font-semibold whitespace-nowrap cursor-pointer ${
                  tab === t.key
                    ? 'bg-[var(--red)] text-white shadow-[0_8px_18px_-6px_rgba(255,59,0,0.45)]'
                    : 'bg-[var(--card)] border border-[var(--line)] text-[var(--ink)] hover:border-[var(--red)]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Tab Content */}
          {tab === 'learning' && (
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-8 items-start">
              <div>
                {myEnrollments.length === 0 ? (
                  <div className="bg-[var(--card)] border border-dashed border-[var(--line)] rounded-2xl p-10 text-center space-y-4">
                    <div className="w-12 h-12 rounded-xl bg-[var(--soft)] text-[var(--red)] grid place-items-center mx-auto">
                      <BookOpen className="w-6 h-6" />
                    </div>
                    <h3 className="text-lg font-bold">আপনি এখনো কোনো কোর্সে এনরোল করেননি</h3>
                    <p className="text-sm text-[var(--mute)] max-w-md mx-auto">
                      আমাদের প্র্যাক্টিক্যাল কোর্স বা eBook সংগ্রহ করলে এখানে আপনার লার্নিং ড্যাশবোর্ড চালু হয়ে যাবে।
                    </p>
                    <button
                      type="button"
                      onClick={() => navigate('#courses')}
                      className="px-5 py-2.5 rounded-xl bg-[var(--red)] text-white text-sm font-semibold cursor-pointer"
                    >
                      কোর্সগুলো দেখুন
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    {myEnrollments.map((enr) => {
                      const prod = products.find((p) => p.id === enr.itemId);
                      if (!prod) return null;
                      const isCourse = prod.type === 'course' || prod.type === 'master';
                      return (
                        <div
                          key={enr.id}
                          className="bg-[var(--card)] border border-[var(--line)] rounded-2xl overflow-hidden flex flex-col"
                        >
                          <div className="aspect-video bg-neutral-900 overflow-hidden">
                            <img
                              src={prod.img}
                              alt={prod.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="p-5 flex-1 flex flex-col gap-3">
                            <div className="text-xs font-semibold text-emerald-600">
                              Active Access · {isCourse ? `${enr.progressPct}% সম্পন্ন` : 'ডাউনলোডের জন্য প্রস্তুত'}
                            </div>
                            <h3 className="font-bold text-lg text-[var(--ink)]">{prod.title}</h3>

                            {isCourse && (
                              <div className="w-full h-2 bg-[var(--bg)] rounded-full overflow-hidden border border-[var(--line)]">
                                <div
                                  className="h-full bg-[var(--red)] transition-all"
                                  style={{ width: `${enr.progressPct}%` }}
                                />
                              </div>
                            )}

                            <div className="mt-auto pt-3 flex items-center gap-2">
                              {isCourse ? (
                                <button
                                  type="button"
                                  onClick={() => setActiveCourseId(prod.id)}
                                  className="flex-1 py-2.5 rounded-xl bg-[var(--red)] hover:bg-[var(--red-d)] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                                >
                                  <PlayCircle className="w-4 h-4" />
                                  <span>ক্লাস শুরু করুন</span>
                                </button>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveCourseId(prod.id);
                                      setShowPdfReader(true);
                                    }}
                                    className="flex-1 py-2.5 rounded-xl bg-[var(--red)] hover:bg-[var(--red-d)] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                                  >
                                    <Download className="w-4 h-4" />
                                    <span>পড়ুন ও ডাউনলোড</span>
                                  </button>
                                </>
                              )}
                              <button
                                type="button"
                                onClick={() => navigate(`#c/${prod.id}`)}
                                className="px-3.5 py-2.5 rounded-xl border border-[var(--line)] text-sm font-medium cursor-pointer"
                              >
                                বিবরণ
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <aside className="space-y-4">
                <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-5 space-y-3">
                  <div className="font-bold text-base">Student Helpline</div>
                  <p className="text-xs text-[var(--mute)]">কোর্স অ্যাক্সেস বা পেমেন্ট সংক্রান্ত যেকোনো প্রয়োজনে যোগাযোগ করুন:</p>
                  <div className="font-mono-num font-bold text-sm text-[var(--ink)]">{site.ph}</div>
                  <div className="text-xs text-[var(--mute)]">{site.em}</div>
                </div>

                {/^https?:\/\//.test(site.comm || '') && (
                  <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-5 space-y-3">
                    <div className="font-bold text-base">কমিউনিটি সাপোর্ট</div>
                    <p className="text-xs text-[var(--mute)]">আমাদের প্রাইভেট কমিউনিটি গ্রুপে যুক্ত হয়ে সরাসরি প্রশ্ন করুন।</p>
                    <a
                      href={site.comm}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-block px-4 py-2 rounded-lg border border-[var(--line)] hover:border-[var(--red)] text-xs font-semibold"
                    >
                      Join Community
                    </a>
                  </div>
                )}
              </aside>
            </div>
          )}

          {tab === 'orders' && (
            <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl overflow-hidden">
              {myOrders.length === 0 ? (
                <div className="p-10 text-center text-[var(--mute)]">আপনার কোনো অর্ডার হিস্ট্রি নেই।</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-[var(--bg)] border-b border-[var(--line)] text-xs text-[var(--mute)]">
                      <tr>
                        <th className="py-3 px-4">Order ID</th>
                        <th className="py-3 px-4">প্রোগ্রাম</th>
                        <th className="py-3 px-4">মাধ্যম</th>
                        <th className="py-3 px-4 text-right">পরিমাণ</th>
                        <th className="py-3 px-4">স্ট্যাটাস</th>
                        <th className="py-3 px-4 text-right">রসিদ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--line)]">
                      {myOrders.map((o) => (
                        <tr key={o.id} className="hover:bg-[var(--bg)]/50">
                          <td className="py-3.5 px-4 font-mono-num text-xs font-semibold">
                            <div>{o.id}</div>
                            <div className="text-[var(--mute)] font-normal">
                              {new Date(o.createdAtMs).toLocaleDateString('en-GB')}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 font-medium">{o.itemTitle}</td>
                          <td className="py-3.5 px-4 text-xs">
                            <div>{o.method}</div>
                            {o.trxId && <div className="text-[var(--mute)] font-mono-num">{o.trxId}</div>}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono-num font-semibold">
                            {formatPrice(o.amount)}
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-flex items-center gap-1 text-xs font-semibold ${
                                o.status === 'paid'
                                  ? 'text-emerald-600'
                                  : o.status === 'pending'
                                    ? 'text-amber-600'
                                    : 'text-[var(--red)]'
                              }`}
                            >
                              {o.status === 'paid' ? (
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              ) : (
                                <Clock className="w-3.5 h-3.5" />
                              )}
                              <span className="capitalize">{o.status}</span>
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => setReceiptOrder(o)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--line)] hover:border-[var(--red)] text-xs font-semibold cursor-pointer"
                            >
                              <Receipt className="w-3.5 h-3.5" />
                              <span>Receipt</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {tab === 'reviews' && (
            <div className="space-y-4">
              {myReviews.length === 0 ? (
                <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-10 text-center text-[var(--mute)]">
                  আপনি এখনো কোনো রিভিউ দেননি।
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {myReviews.map((r) => (
                    <div key={r.id} className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-5 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-0.5 text-amber-500">
                          {Array.from({ length: 5 }).map((_, idx) => (
                            <Star key={idx} className={`w-4 h-4 ${idx < r.rating ? 'fill-current' : 'opacity-25'}`} />
                          ))}
                        </div>
                        <span
                          className={`text-xs font-semibold ${
                            r.status === 'approved' ? 'text-emerald-600' : 'text-amber-600'
                          }`}
                        >
                          {r.status === 'approved' ? 'Published' : 'Awaiting Approval'}
                        </span>
                      </div>
                      <p className="text-sm text-[var(--ink)]">{r.text}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'profile' && <ProfileSettingsPanel />}
        </>
      )}

      {/* Printable Receipt Modal */}
      {receiptOrder && (
        <div
          className="fixed inset-0 z-50 bg-black/60 grid place-items-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setReceiptOrder(null);
          }}
        >
          <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-6 max-w-md w-full relative space-y-4">
            <button
              type="button"
              onClick={() => setReceiptOrder(null)}
              aria-label="Close"
              className="absolute right-4 top-4 text-[var(--mute)] hover:text-[var(--ink)] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="border-b border-[var(--line)] pb-3">
              <div className="text-xs font-bold uppercase tracking-wider text-[var(--red)]">Payment Receipt</div>
              <h3 className="text-xl font-bold mt-1">{site.sn} Academy</h3>
            </div>
            <div className="space-y-2 text-sm tabular-nums">
              <div className="flex justify-between">
                <span className="text-[var(--mute)]">Order ID</span>
                <span className="font-mono-num font-semibold">{receiptOrder.id}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--mute)]">Student</span>
                <span className="font-medium">{receiptOrder.userName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--mute)]">Program</span>
                <span className="font-medium text-right max-w-[200px]">{receiptOrder.itemTitle}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--mute)]">Method</span>
                <span>{receiptOrder.method}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--mute)]">TrxID</span>
                <span className="font-mono-num">{receiptOrder.trxId || receiptOrder.id}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[var(--line)] font-bold text-base">
                <span>Total</span>
                <span className="text-[var(--red)]">{formatPrice(receiptOrder.amount)}</span>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 rounded-lg bg-[var(--red)] text-white text-xs font-semibold cursor-pointer"
              >
                Print Receipt
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
