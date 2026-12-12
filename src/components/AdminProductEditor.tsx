import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Download,
  Eye,
  FileText,
  Film,
  HelpCircle,
  Image as ImageIcon,
  Link2,
  Lock,
  Package,
  PlayCircle,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Upload,
  Video,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CourseLesson, CourseModule, DigitalContentItem, Product, ProductType } from '../types';
import {
  extractYouTubeVideoId,
  formatFileSizeLabel,
  isFirestoreFileUrl,
  isPrivateStreamHost,
  MAX_DIGITAL_FILE_BYTES,
  optimizeImageUpload,
  uploadFirestoreDigitalFile,
} from '../utils/media';
import { getProductUrl } from '../utils/routing';

interface AdminProductEditorProps {
  initialProduct: Product;
  isExisting: boolean;
  onSave: (product: Product) => Promise<void>;
  onCancel: () => void;
}

function parseCurriculumText(raw: string): CourseModule[] {
  const modules: CourseModule[] = [];
  raw.split('\n').forEach((line, idx) => {
    const l = line.trim();
    if (!l) return;
    if (l.startsWith('#')) {
      const parts = l.replace(/^#\s*/, '').split('|');
      modules.push({ title: parts[0].trim(), badge: (parts[1] || '').trim(), lessons: [] });
    } else {
      if (!modules.length) modules.push({ title: 'মডিউল ১', badge: '', lessons: [] });
      const parts = l.split('|');
      const mIdx = modules.length;
      modules[mIdx - 1].lessons.push({
        id: `lesson_${mIdx}_${idx}_${Date.now().toString(36).slice(-3)}`,
        title: parts[0].trim(),
        duration: Number(parts[1] || 0) || 15,
        preview: mIdx === 1 && modules[0].lessons.length === 0,
        videoUrl: (parts[2] || '').trim(),
      });
    }
  });
  return modules;
}

function curriculumToText(modules: CourseModule[]): string {
  return modules
    .map(
      (m) =>
        `# ${m.title}${m.badge ? ` | ${m.badge}` : ''}\n${m.lessons
          .map((l) => `${l.title} | ${l.duration || 0}${l.videoUrl ? ` | ${l.videoUrl}` : ''}`)
          .join('\n')}`
    )
    .join('\n');
}

const FORMAT_OPTIONS: {
  id: ProductType;
  label: string;
  badge: string;
  icon: React.ReactNode;
}[] = [
  { id: 'course', label: 'Course', badge: 'FULL COURSE, RECORDED', icon: <PlayCircle className="w-4 h-4" /> },
  { id: 'master', label: 'Masterclass', badge: 'MASTERCLASS, LIVE RECORDED', icon: <Film className="w-4 h-4" /> },
  { id: 'ebook', label: 'eBook / PDF', badge: 'EBOOK EDITION, PDF DOWNLOAD', icon: <BookOpen className="w-4 h-4" /> },
  { id: 'template', label: 'Shop', badge: 'SHOP PRODUCT, DIGITAL ACCESS', icon: <ShoppingBag className="w-4 h-4" /> },
];

const QUICK_COVERS = [
  '/src/assets/images/course_ecommerce_1796298056107.jpg',
  '/src/assets/images/course_marketing_1796298056942.jpg',
  '/src/assets/images/course_masterclass_1796298056657.jpg',
  '/src/assets/images/ebook_workbook_1796298056251.jpg',
  '/src/assets/images/hero_academy_mentor_1796298056529.jpg',
  '/src/assets/images/founder_portrait_1796298056548.jpg',
];

export const AdminProductEditor: React.FC<AdminProductEditorProps> = ({
  initialProduct,
  isExisting,
  onSave,
  onCancel,
}) => {
  const { user, site, products, formatPrice, navigate, showToast, fetchCourseVideoMap } = useApp();

  const [draft, setDraft] = useState<Product>(() => {
    const initIsVideo = initialProduct.type === 'course' || initialProduct.type === 'master';
    const initCanDownload = initIsVideo ? false : initialProduct.allowDownload !== false;
    return {
      ...initialProduct,
      allowDownload: initCanDownload,
      allowOnlineRead: initIsVideo ? false : initCanDownload ? initialProduct.allowOnlineRead === true : true,
      ebookDetails: initialProduct.ebookDetails || '',
    digitalItems: initialProduct.digitalItems
      ? initialProduct.digitalItems.map((item) => ({ ...item }))
      : [],
    sections: { ...initialProduct.sections },
    faq: initialProduct.faq ? initialProduct.faq.map((f) => ({ ...f })) : [],
      modules: initialProduct.modules
        ? initialProduct.modules.map((m) => ({
            ...m,
            lessons: m.lessons.map((l) => ({ ...l })),
          }))
        : [],
    };
  });

  const [outText, setOutText] = useState(() => (initialProduct.outcomes || []).join('\n'));
  const [prevPaidPrice, setPrevPaidPrice] = useState<number>(initialProduct.price > 0 ? initialProduct.price : 999);
  const [saving, setSaving] = useState(false);

  // Clean toggles for uncluttered workspace
  const [expandedModules, setExpandedModules] = useState<Record<number, boolean>>(() => {
    const map: Record<number, boolean> = {};
    (initialProduct.modules || []).forEach((_, idx) => {
      map[idx] = idx === 0;
    });
    return map;
  });
  const [expandedExtras, setExpandedExtras] = useState<Record<string, boolean>>({});
  const [showBulkCur, setShowBulkCur] = useState(false);
  const [curText, setCurText] = useState(() => curriculumToText(initialProduct.modules || []));
  const [showBulkDigital, setShowBulkDigital] = useState(false);
  const [digitalBulkText, setDigitalBulkText] = useState('');
  const [showMoreDetails, setShowMoreDetails] = useState(false);
  const [showDigitalSection, setShowDigitalSection] = useState(
    initialProduct.type === 'ebook' || initialProduct.type === 'template' || Boolean(initialProduct.fileUrl)
  );
  const [showFaqSection, setShowFaqSection] = useState(Boolean(initialProduct.faq?.length));

  const [thumbBroken, setThumbBroken] = useState(false);
  const [thumbDragOver, setThumbDragOver] = useState(false);
  const [thumbOptimizing, setThumbOptimizing] = useState(false);
  const [thumbMeta, setThumbMeta] = useState<string>('');
  const [fileUploadPct, setFileUploadPct] = useState<number | null>(null);
  const [fileUploadError, setFileUploadError] = useState('');

  useEffect(() => {
    if (!isExisting) return;
    let cancelled = false;
    fetchCourseVideoMap(initialProduct.id, true).then((vaultMap) => {
      if (cancelled || !vaultMap || Object.keys(vaultMap).length === 0) return;
      setDraft((prev) => ({
        ...prev,
        modules: prev.modules.map((mod) => ({
          ...mod,
          lessons: mod.lessons.map((lesson) => {
            if (lesson.videoUrl?.trim()) return lesson;
            const storedUrl = vaultMap[lesson.id];
            return storedUrl ? { ...lesson, videoUrl: storedUrl, hasVideo: true } : lesson;
          }),
        })),
      }));
    });
    return () => {
      cancelled = true;
    };
  }, [isExisting, initialProduct.id, fetchCourseVideoMap]);

  const handleThumbnailFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      showToast('অনুগ্রহ করে একটি সঠিক ইমেজ ফাইল (JPG, PNG বা WebP) নির্বাচন করুন');
      return;
    }
    setThumbOptimizing(true);
    try {
      const optimized = await optimizeImageUpload(file, {
        maxWidth: 1600,
        maxDataUrlLength: 195000,
      });
      setThumbBroken(false);
      setDraft((prev) => ({ ...prev, img: optimized.dataUrl }));
      setThumbMeta(`${optimized.width}×${optimized.height}`);
      showToast(`HD থাম্বনেইল আপলোড হয়েছে (${optimized.width}×${optimized.height})`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'থাম্বনেইল আপলোড করা যায়নি');
    } finally {
      setThumbOptimizing(false);
    }
  };

  const isVideoFormat = draft.type === 'course' || draft.type === 'master';
  const totalLessons = draft.modules.reduce((acc, m) => acc + m.lessons.length, 0);
  const totalMinutes = draft.modules.reduce(
    (acc, m) => acc + m.lessons.reduce((s, l) => s + (Number(l.duration) || 0), 0),
    0
  );

  const toggleModuleOpen = (idx: number) => {
    setExpandedModules((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const addModule = () => {
    const nextIdx = draft.modules.length;
    const nextModules: CourseModule[] = [
      ...draft.modules,
      {
        title: `মডিউল ${nextIdx + 1}`,
        badge: '',
        lessons: [
          {
            id: `lesson_${Date.now().toString(36)}`,
            title: '',
            duration: 15,
            preview: nextIdx === 0,
            videoUrl: '',
            summary: '',
          },
        ],
      },
    ];
    setDraft({ ...draft, modules: nextModules });
    setExpandedModules((prev) => ({ ...prev, [nextIdx]: true }));
  };

  const moveModule = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= draft.modules.length) return;
    const next = [...draft.modules];
    [next[idx], next[target]] = [next[target], next[idx]];
    setDraft({ ...draft, modules: next });
    setExpandedModules((prev) => ({
      ...prev,
      [idx]: prev[target],
      [target]: prev[idx],
    }));
  };

  const addLesson = (mIdx: number) => {
    const next = [...draft.modules];
    const newLesson: CourseLesson = {
      id: `lesson_${mIdx + 1}_${Date.now().toString(36)}`,
      title: '',
      duration: 15,
      preview: false,
      videoUrl: '',
      resourceUrl: '',
      summary: '',
    };
    next[mIdx] = { ...next[mIdx], lessons: [...next[mIdx].lessons, newLesson] };
    setDraft({ ...draft, modules: next });
    setExpandedModules((prev) => ({ ...prev, [mIdx]: true }));
  };

  const moveLesson = (mIdx: number, lIdx: number, dir: -1 | 1) => {
    const target = lIdx + dir;
    const lessons = [...draft.modules[mIdx].lessons];
    if (target < 0 || target >= lessons.length) return;
    [lessons[lIdx], lessons[target]] = [lessons[target], lessons[lIdx]];
    const next = [...draft.modules];
    next[mIdx] = { ...next[mIdx], lessons };
    setDraft({ ...draft, modules: next });
  };

  const updateLesson = (mIdx: number, lIdx: number, patch: Partial<CourseLesson>) => {
    const next = [...draft.modules];
    const lessons = [...next[mIdx].lessons];
    lessons[lIdx] = { ...lessons[lIdx], ...patch };
    next[mIdx] = { ...next[mIdx], lessons };
    setDraft({ ...draft, modules: next });
  };

  const digitalItems = draft.digitalItems || [];

  const addDigitalItem = () => {
    const nextItem: DigitalContentItem = {
      id: `item_${Date.now().toString(36)}_${digitalItems.length + 1}`,
      title: '',
      description: '',
      meta: '',
    };
    setDraft({ ...draft, digitalItems: [...digitalItems, nextItem] });
  };

  const updateDigitalItem = (idx: number, patch: Partial<DigitalContentItem>) => {
    const next = [...digitalItems];
    next[idx] = { ...next[idx], ...patch };
    setDraft({ ...draft, digitalItems: next });
  };

  const moveDigitalItem = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= digitalItems.length) return;
    const next = [...digitalItems];
    [next[idx], next[target]] = [next[target], next[idx]];
    setDraft({ ...draft, digitalItems: next });
  };

  const applyBulkDigitalItems = () => {
    const parsed: DigitalContentItem[] = [];
    digitalBulkText.split('\n').forEach((rawLine, idx) => {
      const line = rawLine.trim();
      if (!line) return;
      const parts = line.split('|').map((s) => s.trim());
      if (!parts[0]) return;
      parsed.push({
        id: `item_${Date.now().toString(36)}_${idx}`,
        title: parts[0].slice(0, 200),
        meta: (parts[1] || '').slice(0, 60),
        description: (parts[2] || '').slice(0, 1500),
      });
    });
    if (parsed.length === 0) {
      showToast('অন্তত একটি প্রোডাক্ট বা অধ্যায়ের নাম লিখুন');
      return;
    }
    setDraft({ ...draft, digitalItems: [...digitalItems, ...parsed].slice(0, 50) });
    setDigitalBulkText('');
    setShowBulkDigital(false);
    showToast(`${parsed.length}টি আইটেম যোগ করা হয়েছে`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.title.trim()) {
      showToast('প্রোডাক্টের নাম লিখুন');
      return;
    }
    setSaving(true);
    try {
      const canDownload = isVideoFormat ? false : draft.allowDownload !== false;
      const next: Product = {
        ...draft,
        title: draft.title.trim(),
        allowDownload: canDownload,
        allowOnlineRead: isVideoFormat ? false : canDownload ? draft.allowOnlineRead === true : true,
        ebookDetails: (draft.ebookDetails || '').trim().slice(0, 10000),
        digitalItems: (draft.digitalItems || [])
          .filter((item) => item.title.trim())
          .slice(0, 50)
          .map((item, idx) => ({
            id: item.id || `item_${idx + 1}`,
            title: item.title.trim().slice(0, 200),
            description: (item.description || '').trim().slice(0, 1500),
            meta: (item.meta || '').trim().slice(0, 60),
          })),
        modules: isVideoFormat
          ? draft.modules.map((m) => ({
              ...m,
              lessons: m.lessons.filter((l) => l.title.trim()),
            }))
          : [],
        faq: draft.faq.filter((f) => f.q.trim() && f.a.trim()),
        outcomes: outText
          .split('\n')
          .map((x) => x.trim())
          .filter(Boolean),
      };
      await onSave(next);
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    'w-full px-3.5 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-sm text-[var(--ink)] placeholder:text-[var(--mute)]/70 focus:outline-none focus:border-[var(--red)] transition-colors';

  const curriculumBlock = (
    <section className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[var(--soft)] text-[var(--red)] grid place-items-center shrink-0">
            <Film className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-bold text-sm sm:text-base text-[var(--ink)]">Modules &amp; Lessons</h3>
            <p className="text-xs text-[var(--mute)] tabular-nums">
              {draft.modules.length} modules · {totalLessons} lessons · {totalMinutes} min · YouTube Unlisted Protected
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setCurText(curriculumToText(draft.modules));
              setShowBulkCur((v) => !v);
            }}
            className="px-3 py-1.5 rounded-lg border border-[var(--line)] bg-[var(--bg)] hover:border-[var(--red)] text-xs font-medium text-[var(--ink)] cursor-pointer transition-colors"
          >
            {showBulkCur ? 'Visual Mode' : 'Bulk Paste'}
          </button>
          <button
            type="button"
            onClick={addModule}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--red)] hover:bg-[var(--red-d)] text-white text-xs font-semibold cursor-pointer transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Module</span>
          </button>
        </div>
      </div>

      {showBulkCur ? (
        <div className="space-y-3">
          <textarea
            value={curText}
            onChange={(e) => setCurText(e.target.value)}
            placeholder="# Module Name&#10;Lesson Title | 20 | https://youtu.be/..."
            className="w-full min-h-[150px] px-3.5 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-sm font-mono-num focus:outline-none focus:border-[var(--red)]"
          />
          <button
            type="button"
            onClick={() => {
              const parsed = parseCurriculumText(curText);
              setDraft({ ...draft, modules: parsed });
              const openAll: Record<number, boolean> = {};
              parsed.forEach((_, idx) => {
                openAll[idx] = idx === 0;
              });
              setExpandedModules(openAll);
              setShowBulkCur(false);
              showToast('কারিকুলাম আপডেট হয়েছে');
            }}
            className="px-4 py-2 rounded-lg bg-[var(--red)] text-white text-xs font-semibold cursor-pointer"
          >
            Apply
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {draft.modules.length === 0 ? (
            <button
              type="button"
              onClick={addModule}
              className="w-full py-6 rounded-xl border border-dashed border-[var(--line)] hover:border-[var(--red)] bg-[var(--bg)] text-xs font-medium text-[var(--mute)] hover:text-[var(--ink)] cursor-pointer transition-colors"
            >
              + প্রথম মডিউল যোগ করুন
            </button>
          ) : (
            draft.modules.map((mod, mIdx) => {
              const isOpen = Boolean(expandedModules[mIdx]);
              const modMins = mod.lessons.reduce((s, l) => s + (Number(l.duration) || 0), 0);

              return (
                <div
                  key={mIdx}
                  className="rounded-xl border border-[var(--line)] bg-[var(--bg)] overflow-hidden"
                >
                  {/* Module Header */}
                  <div className="px-3.5 py-2.5 flex flex-wrap items-center gap-2 bg-[var(--card)]/70">
                    <button
                      type="button"
                      onClick={() => toggleModuleOpen(mIdx)}
                      aria-label={isOpen ? 'Collapse module' : 'Expand module'}
                      className="w-7 h-7 rounded-lg bg-[var(--soft)] text-[var(--red)] grid place-items-center shrink-0 cursor-pointer"
                    >
                      {isOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                    </button>

                    <span className="text-xs font-bold text-[var(--mute)] tabular-nums shrink-0">
                      #{String(mIdx + 1).padStart(2, '0')}
                    </span>

                    <input
                      value={mod.title}
                      onChange={(e) => {
                        const next = [...draft.modules];
                        next[mIdx] = { ...next[mIdx], title: e.target.value };
                        setDraft({ ...draft, modules: next });
                      }}
                      placeholder="Module title..."
                      className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-lg border border-transparent hover:border-[var(--line)] focus:border-[var(--red)] bg-transparent text-sm font-semibold text-[var(--ink)] focus:outline-none"
                    />

                    <span className="text-[11px] text-[var(--mute)] tabular-nums whitespace-nowrap">
                      {mod.lessons.length} lessons · {modMins}m
                    </span>

                    <div className="flex items-center gap-1 shrink-0">
                      {mIdx > 0 && (
                        <button
                          type="button"
                          onClick={() => moveModule(mIdx, -1)}
                          aria-label="Move module up"
                          className="p-1.5 rounded-lg text-[var(--mute)] hover:text-[var(--ink)] hover:bg-[var(--bg)] cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {mIdx < draft.modules.length - 1 && (
                        <button
                          type="button"
                          onClick={() => moveModule(mIdx, 1)}
                          aria-label="Move module down"
                          className="p-1.5 rounded-lg text-[var(--mute)] hover:text-[var(--ink)] hover:bg-[var(--bg)] cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            modules: draft.modules.filter((_, i) => i !== mIdx),
                          })
                        }
                        aria-label="Delete module"
                        className="p-1.5 rounded-lg text-[var(--red)] hover:bg-[var(--soft)] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Expanded Lessons */}
                  {isOpen && (
                    <div className="p-3 space-y-2.5 border-t border-[var(--line)]">
                      {mod.lessons.map((lesson, lIdx) => {
                        const extraKey = `${mIdx}_${lIdx}`;
                        const hasExtra = Boolean(lesson.resourceUrl?.trim() || lesson.summary?.trim());
                        const showExtra = Boolean(expandedExtras[extraKey] || hasExtra);
                        const hasVideo = Boolean(lesson.videoUrl?.trim() || lesson.hasVideo);
                        const ytId = extractYouTubeVideoId(lesson.videoUrl);
                        const isPrivate = !ytId && isPrivateStreamHost(lesson.videoUrl);

                        return (
                          <div
                            key={lesson.id || lIdx}
                            className="p-3 rounded-xl bg-[var(--card)] border border-[var(--line)] space-y-2.5"
                          >
                            {/* Row 1: # + Title + Duration + Preview + Controls */}
                            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                              <span className="text-[11px] font-bold text-[var(--mute)] tabular-nums w-5 shrink-0">
                                {lIdx + 1}.
                              </span>

                              <input
                                value={lesson.title}
                                onChange={(e) => updateLesson(mIdx, lIdx, { title: e.target.value })}
                                placeholder={`Lesson ${lIdx + 1} title`}
                                className="flex-1 min-w-[160px] px-3 py-1.5 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-sm font-medium focus:outline-none focus:border-[var(--red)]"
                              />

                              <div className="flex items-center gap-1.5 shrink-0">
                                <input
                                  type="number"
                                  min={1}
                                  value={lesson.duration}
                                  onChange={(e) =>
                                    updateLesson(mIdx, lIdx, { duration: Number(e.target.value) || 0 })
                                  }
                                  aria-label="Duration minutes"
                                  className="w-16 px-2 py-1.5 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-xs text-center tabular-nums focus:outline-none focus:border-[var(--red)]"
                                />
                                <span className="text-[11px] text-[var(--mute)]">min</span>
                              </div>

                              <button
                                type="button"
                                onClick={() => updateLesson(mIdx, lIdx, { preview: !lesson.preview })}
                                className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors shrink-0 ${
                                  lesson.preview
                                    ? 'border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                                    : 'border-[var(--line)] bg-[var(--bg)] text-[var(--mute)] hover:text-[var(--ink)]'
                                }`}
                              >
                                {lesson.preview ? 'Free Preview' : 'Locked'}
                              </button>

                              <div className="flex items-center gap-0.5 shrink-0">
                                {lIdx > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => moveLesson(mIdx, lIdx, -1)}
                                    aria-label="Move lesson up"
                                    className="p-1.5 rounded-lg text-[var(--mute)] hover:text-[var(--ink)] cursor-pointer"
                                  >
                                    <ArrowUp className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                {lIdx < mod.lessons.length - 1 && (
                                  <button
                                    type="button"
                                    onClick={() => moveLesson(mIdx, lIdx, 1)}
                                    aria-label="Move lesson down"
                                    className="p-1.5 rounded-lg text-[var(--mute)] hover:text-[var(--ink)] cursor-pointer"
                                  >
                                    <ArrowDown className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    const next = [...draft.modules];
                                    next[mIdx] = {
                                      ...next[mIdx],
                                      lessons: next[mIdx].lessons.filter((_, i) => i !== lIdx),
                                    };
                                    setDraft({ ...draft, modules: next });
                                  }}
                                  aria-label="Remove lesson"
                                  className="p-1.5 rounded-lg text-[var(--red)] hover:bg-[var(--soft)] cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            {/* Row 2: Clean Video Link + Unlisted Protection Tag + Notes/PDF Toggle */}
                            <div className="pl-0 sm:pl-7 flex flex-wrap sm:flex-nowrap items-center gap-2">
                              <div className="relative flex-1 min-w-[200px]">
                                <Video
                                  className={`w-3.5 h-3.5 absolute left-3 top-2.5 ${
                                    hasVideo ? 'text-emerald-600' : 'text-[var(--mute)]'
                                  }`}
                                />
                                <input
                                  value={lesson.videoUrl || ''}
                                  onChange={(e) => updateLesson(mIdx, lIdx, { videoUrl: e.target.value })}
                                  placeholder="Bunny Stream / Cloudflare Stream / Vimeo Private / YouTube Unlisted বা MP4"
                                  className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-xs focus:outline-none focus:border-[var(--red)]"
                                />
                              </div>

                              {ytId && (
                                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-500/30 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 shrink-0">
                                  <ShieldCheck className="w-3 h-3" />
                                  <span>Unlisted Shield</span>
                                </span>
                              )}
                              {isPrivate && (
                                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-sky-50 dark:bg-sky-950/50 border border-sky-500/30 text-[11px] font-semibold text-sky-700 dark:text-sky-300 shrink-0">
                                  <ShieldCheck className="w-3 h-3" />
                                  <span>Private Stream</span>
                                </span>
                              )}

                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedExtras((prev) => ({ ...prev, [extraKey]: !showExtra }))
                                }
                                className="px-2.5 py-1.5 rounded-lg border border-[var(--line)] bg-[var(--bg)] hover:border-[var(--red)] text-[11px] font-medium text-[var(--mute)] hover:text-[var(--ink)] cursor-pointer shrink-0"
                              >
                                {showExtra ? 'Hide Notes' : '+ Lesson Notes'}
                              </button>
                            </div>

                            {/* Optional Lesson Notes */}
                            {showExtra && (
                              <div className="pl-0 sm:pl-7 pt-0.5">
                                <input
                                  value={lesson.summary || ''}
                                  onChange={(e) => updateLesson(mIdx, lIdx, { summary: e.target.value })}
                                  placeholder="Short lesson summary (optional)"
                                  className="w-full px-3 py-1.5 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-xs focus:outline-none focus:border-[var(--red)]"
                                />
                              </div>
                            )}
                          </div>
                        );
                      })}

                      <button
                        type="button"
                        onClick={() => addLesson(mIdx)}
                        className="w-full py-2 rounded-lg border border-dashed border-[var(--line)] hover:border-[var(--red)] bg-[var(--card)]/50 text-xs font-semibold text-[var(--ink)] cursor-pointer transition-colors"
                      >
                        + Add Lesson
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </section>
  );

  const ebookContentBlock = (
    <section className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[var(--soft)] text-[var(--red)] grid place-items-center shrink-0">
            <BookOpen className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-bold text-sm sm:text-base text-[var(--ink)]">
              {draft.type === 'ebook' ? 'eBook / PDF Details & Included Contents' : 'Shop Product Details & Included Items'}
            </h3>
            <p className="text-xs text-[var(--mute)] tabular-nums">
              {digitalItems.length} {digitalItems.length === 1 ? 'item' : 'items'} added · Shown instead of course modules
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowBulkDigital((v) => !v)}
            className="px-3 py-1.5 rounded-xl border border-[var(--line)] hover:border-[var(--red)] bg-[var(--bg)] text-xs font-semibold text-[var(--ink)] cursor-pointer transition-colors"
          >
            {showBulkDigital ? 'Close Bulk' : 'Bulk Add'}
          </button>
          <button
            type="button"
            onClick={addDigitalItem}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[var(--red)] hover:bg-[var(--red-d)] text-white text-xs font-bold cursor-pointer transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Product / Chapter</span>
          </button>
        </div>
      </div>

      {/* Rich PDF / Bundle Description */}
      <label className="block text-xs font-semibold space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span>Detailed PDF Description (এই PDF-এ কী কী থাকছে তার বিস্তারিত বিবরণ)</span>
          <span className="text-[11px] font-normal text-[var(--mute)] tabular-nums">
            {(draft.ebookDetails || '').length}/10000
          </span>
        </div>
        <textarea
          maxLength={10000}
          value={draft.ebookDetails || ''}
          onChange={(e) => setDraft({ ...draft, ebookDetails: e.target.value })}
          placeholder="PDF বা ই-বুকের বিস্তারিত বর্ণনা লিখুন — কী কী টপিক কভার করা হয়েছে, কীভাবে গাইডটি কাজে লাগবে, অথবা বান্ডেলে কী কী ফাইল থাকছে..."
          className="w-full min-h-[110px] px-3.5 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-sm text-[var(--ink)] placeholder:text-[var(--mute)]/70 focus:outline-none focus:border-[var(--red)] transition-colors"
        />
      </label>

      {showBulkDigital && (
        <div className="p-3.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] space-y-2.5">
          <div className="text-xs text-[var(--mute)]">
            প্রতি লাইনে একটি আইটেম লিখুন: <code>Product or Chapter Name | Tag/Pages (optional) | Description</code>
          </div>
          <textarea
            value={digitalBulkText}
            onChange={(e) => setDigitalBulkText(e.target.value)}
            placeholder={
              'YouTube Thumbnail Psychology | 35 Pages PDF | High-CTR থাম্বনেইল কালার, ফন্ট ও লেআউট গাইড।\n50+ Editable PSD Pack | Bonus Pack | রেডি-টু-ইউজ ফটোশপ ও ক্যানভা রিসোর্স প্যাক।'
            }
            className="w-full min-h-[110px] p-3 rounded-xl border border-[var(--line)] bg-[var(--card)] text-xs font-mono-num focus:outline-none focus:border-[var(--red)]"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowBulkDigital(false)}
              className="px-3 py-1.5 rounded-lg border border-[var(--line)] text-xs cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={applyBulkDigitalItems}
              className="px-4 py-1.5 rounded-lg bg-[var(--red)] text-white text-xs font-bold cursor-pointer"
            >
              Add Items
            </button>
          </div>
        </div>
      )}

      {/* Included Products / Chapters List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[var(--ink)]">
            Included Products / Chapters (অনেকগুলো প্রোডাক্ট বা অধ্যায় থাকলে প্রতিটির নাম ও বিবরণ যোগ করুন)
          </span>
        </div>

        {digitalItems.length === 0 ? (
          <div className="p-6 rounded-xl border border-dashed border-[var(--line)] text-center space-y-2.5 bg-[var(--bg)]/50">
            <Package className="w-6 h-6 text-[var(--mute)] mx-auto" />
            <div className="text-xs text-[var(--mute)]">
              PDF-এ একাধিক অধ্যায় বা একাধিক প্রোডাক্ট থাকলে নিচের বাটনে ক্লিক করে প্রতিটির নাম ও বিবরণ যোগ করুন।
            </div>
            <button
              type="button"
              onClick={addDigitalItem}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--red)] text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add First Product / Chapter</span>
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {digitalItems.map((item, idx) => (
              <div
                key={item.id || idx}
                className="p-3.5 rounded-xl border border-[var(--line)] bg-[var(--bg)]/70 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-xs font-bold text-[var(--ink)]">
                    <span className="w-6 h-6 rounded-md bg-[var(--soft)] text-[var(--red)] grid place-items-center text-[11px] tabular-nums">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span>Item #{idx + 1}</span>
                  </span>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveDigitalItem(idx, -1)}
                      disabled={idx === 0}
                      aria-label="Move item up"
                      className="p-1.5 rounded-lg border border-[var(--line)] bg-[var(--card)] text-[var(--mute)] hover:text-[var(--ink)] disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveDigitalItem(idx, 1)}
                      disabled={idx === digitalItems.length - 1}
                      aria-label="Move item down"
                      className="p-1.5 rounded-lg border border-[var(--line)] bg-[var(--card)] text-[var(--mute)] hover:text-[var(--ink)] disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          digitalItems: digitalItems.filter((_, i) => i !== idx),
                        })
                      }
                      aria-label="Delete item"
                      className="p-1.5 rounded-lg border border-[var(--line)] bg-[var(--card)] text-[var(--red)] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-[1fr_170px] gap-2.5">
                  <input
                    maxLength={200}
                    value={item.title}
                    onChange={(e) => updateDigitalItem(idx, { title: e.target.value })}
                    placeholder="Product / Chapter Name (e.g. Viral Thumbnail PSD Pack)"
                    className="w-full px-3 py-2 rounded-lg border border-[var(--line)] bg-[var(--card)] text-xs sm:text-sm font-semibold focus:outline-none focus:border-[var(--red)]"
                  />
                  <input
                    maxLength={60}
                    value={item.meta || ''}
                    onChange={(e) => updateDigitalItem(idx, { meta: e.target.value })}
                    placeholder="Tag / Pages (e.g. 40 Pages)"
                    className="w-full px-3 py-2 rounded-lg border border-[var(--line)] bg-[var(--card)] text-xs focus:outline-none focus:border-[var(--red)]"
                  />
                </div>

                <textarea
                  maxLength={1500}
                  value={item.description}
                  onChange={(e) => updateDigitalItem(idx, { description: e.target.value })}
                  placeholder="এই প্রোডাক্ট বা অধ্যায়ে কী কী রয়েছে তার সংক্ষিপ্ত বিবরণ লিখুন..."
                  className="w-full min-h-[64px] px-3 py-2 rounded-lg border border-[var(--line)] bg-[var(--card)] text-xs sm:text-sm focus:outline-none focus:border-[var(--red)]"
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );

  const digitalFileBlock = (
    <section className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[var(--soft)] text-[var(--red)] grid place-items-center shrink-0">
            <FileText className="w-4 h-4" />
          </div>
          <h3 className="font-bold text-sm sm:text-base text-[var(--ink)]">
            Digital File / PDF Upload &amp; Access Control
          </h3>
        </div>
        {draft.fileUrl && (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Attached</span>
          </span>
        )}
      </div>

      {/* Per-Product Download & Online Reader Permissions (eBook & Shop Only) */}
      <div className="space-y-3">
        <div className="p-3.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <div
              className={`w-8 h-8 rounded-lg grid place-items-center shrink-0 ${
                draft.allowDownload !== false
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                  : 'bg-[var(--soft)] text-[var(--red)]'
              }`}
            >
              {draft.allowDownload !== false ? (
                <Download className="w-4 h-4" />
              ) : (
                <Lock className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-[var(--ink)]">
                Download Permission (ডাউনলোড সুবিধা)
              </div>
              <div className="text-[11px] text-[var(--mute)] mt-0.5">
                {draft.allowDownload !== false
                  ? draft.allowOnlineRead === true
                    ? 'ইউজাররা এই প্রোডাক্ট ডাউনলোড করতে পারবে এবং অনলাইনে পড়তে পারবে।'
                    : 'ইউজাররা এই প্রোডাক্ট ডাউনলোড করতে পারবে (অনলাইন রিডার বন্ধ থাকবে)।'
                  : 'ডাউনলোড বন্ধ — ইউজাররা শুধুমাত্র ড্যাশবোর্ডে অনলাইনে পড়তে পারবে।'}
              </div>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={draft.allowDownload !== false}
            onClick={() => {
              const nextAllowDownload = !(draft.allowDownload !== false);
              setDraft({
                ...draft,
                allowDownload: nextAllowDownload,
                allowOnlineRead: nextAllowDownload ? draft.allowOnlineRead === true : true,
              });
            }}
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors shrink-0 ${
              draft.allowDownload !== false
                ? 'border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                : 'border-[var(--red)]/35 bg-[var(--soft)] text-[var(--red)]'
            }`}
          >
            <span
              className={`w-7 h-4 rounded-full relative transition-colors ${
                draft.allowDownload !== false
                  ? 'bg-emerald-600'
                  : 'bg-neutral-400 dark:bg-neutral-600'
              }`}
            >
              <span
                className={`absolute top-0.5 w-3 h-3 rounded-full bg-white transition-transform ${
                  draft.allowDownload !== false ? 'translate-x-3.5' : 'translate-x-0.5'
                }`}
              />
            </span>
            <span>{draft.allowDownload !== false ? 'Allow Download' : 'Read Online Only'}</span>
          </button>
        </div>

        {/* Online Reader Switch */}
        <div className="p-3.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <div
              className={`w-8 h-8 rounded-lg grid place-items-center shrink-0 ${
                draft.allowDownload === false || draft.allowOnlineRead === true
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                  : 'bg-[var(--card)] text-[var(--mute)] border border-[var(--line)]'
              }`}
            >
              <Eye className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-[var(--ink)]">
                Online Reader (অনলাইনে পড়ার অপশন)
              </div>
              <div className="text-[11px] text-[var(--mute)] mt-0.5">
                {draft.allowDownload === false
                  ? 'ডাউনলোড বন্ধ থাকায় অনলাইন রিডার স্বয়ংক্রিয়ভাবে চালু থাকবে।'
                  : draft.allowOnlineRead === true
                    ? 'ড্যাশবোর্ডে "অনলাইনে পড়ুন" বাটন ও PDF রিডার চালু থাকবে।'
                    : 'অনলাইন রিডার বন্ধ — ড্যাশবোর্ডে "অনলাইনে পড়ুন" দেখাবে না, শুধু ডাউনলোড করা যাবে।'}
              </div>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            disabled={draft.allowDownload === false}
            aria-checked={draft.allowDownload === false || draft.allowOnlineRead === true}
            onClick={() => {
              if (draft.allowDownload === false) return;
              setDraft({ ...draft, allowOnlineRead: !(draft.allowOnlineRead === true) });
            }}
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors shrink-0 ${
              draft.allowDownload === false
                ? 'border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 opacity-75 cursor-not-allowed'
                : draft.allowOnlineRead === true
                  ? 'border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 cursor-pointer'
                  : 'border-[var(--line)] bg-[var(--card)] text-[var(--mute)] hover:text-[var(--ink)] cursor-pointer'
            }`}
          >
            <span
              className={`w-7 h-4 rounded-full relative transition-colors ${
                draft.allowDownload === false || draft.allowOnlineRead === true
                  ? 'bg-emerald-600'
                  : 'bg-neutral-400 dark:bg-neutral-600'
              }`}
            >
              <span
                className={`absolute top-0.5 w-3 h-3 rounded-full bg-white transition-transform ${
                  draft.allowDownload === false || draft.allowOnlineRead === true
                    ? 'translate-x-3.5'
                    : 'translate-x-0.5'
                }`}
              />
            </span>
            <span>
              {draft.allowDownload === false
                ? 'Always On'
                : draft.allowOnlineRead === true
                  ? 'Reader On'
                  : 'Reader Off'}
            </span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        <label className="text-xs font-semibold space-y-1.5">
          <span>File Name</span>
          <input
            value={draft.fileName || ''}
            onChange={(e) => setDraft({ ...draft, fileName: e.target.value })}
            placeholder="e.g. Action-Workbook.pdf"
            className={inputCls}
          />
        </label>

        <label className="text-xs font-semibold space-y-1.5">
          <span>Direct / Drive Link</span>
          <div className="relative">
            <Link2 className="w-4 h-4 text-[var(--mute)] absolute left-3 top-3" />
            <input
              value={
                draft.fileUrl?.startsWith('data:') || isFirestoreFileUrl(draft.fileUrl)
                  ? ''
                  : draft.fileUrl || ''
              }
              onChange={(e) => {
                setFileUploadError('');
                setDraft({ ...draft, fileUrl: e.target.value });
              }}
              placeholder={
                isFirestoreFileUrl(draft.fileUrl)
                  ? 'Uploaded to Cloud (paste URL to replace)'
                  : 'https://drive.google.com/...'
              }
              className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-sm focus:outline-none focus:border-[var(--red)]"
            />
          </div>
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <label
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-dashed border-[var(--line)] bg-[var(--bg)] hover:border-[var(--red)] text-xs font-semibold transition-colors ${
            fileUploadPct !== null ? 'opacity-65 cursor-wait' : 'cursor-pointer'
          }`}
        >
          <Upload className="w-4 h-4 text-[var(--red)]" />
          <span>
            {fileUploadPct !== null
              ? `Uploading... ${fileUploadPct}%`
              : 'Upload PDF / ZIP (Max 25 MB)'}
          </span>
          <input
            type="file"
            accept=".pdf,.zip,.txt,.doc,.docx"
            disabled={fileUploadPct !== null}
            className="hidden"
            onChange={async (e) => {
              const inputEl = e.currentTarget;
              const file = inputEl.files?.[0];
              inputEl.value = '';
              if (!file) return;
              setFileUploadError('');

              if (file.size > MAX_DIGITAL_FILE_BYTES) {
                const msg = `ফাইলটি ২৫ MB-এর বেশি (${formatFileSizeLabel(file.size)})।`;
                setFileUploadError(msg);
                showToast(msg);
                return;
              }

              try {
                setFileUploadPct(1);
                const uploaded = await uploadFirestoreDigitalFile({
                  file,
                  productId: draft.id,
                  isFree: Number(draft.price || 0) <= 0,
                  uploadedBy: user?.uid || 'admin',
                  onProgress: (pct) => setFileUploadPct(pct),
                });
                setDraft((prev) => ({
                  ...prev,
                  fileUrl: uploaded.fileUrl,
                  fileName: uploaded.fileName,
                  size:
                    !prev.size || /^\d+(\.\d+)?\s*(KB|MB)$/i.test(prev.size.trim())
                      ? uploaded.sizeLabel
                      : prev.size,
                }));
                showToast(`আপলোড সম্পন্ন: ${uploaded.fileName}`);
              } catch (err) {
                const msg = err instanceof Error ? err.message : 'আপলোড করা যায়নি।';
                setFileUploadError(msg);
                showToast(msg);
              } finally {
                setFileUploadPct(null);
              }
            }}
          />
        </label>

        {draft.fileUrl && (
          <div className="flex items-center gap-3 text-xs">
            <span className="text-[var(--mute)] truncate max-w-[240px]">
              {isFirestoreFileUrl(draft.fileUrl) ? `Cloud Ready${draft.size ? ` · ${draft.size}` : ''}` : draft.fileName || 'File attached'}
            </span>
            <button
              type="button"
              onClick={() => {
                setFileUploadError('');
                setDraft({ ...draft, fileUrl: '' });
              }}
              className="text-[var(--red)] font-semibold hover:underline cursor-pointer"
            >
              Remove
            </button>
          </div>
        )}
      </div>

      {fileUploadPct !== null && (
        <div className="h-1.5 rounded-full bg-[var(--bg)] overflow-hidden">
          <div
            className="h-full bg-[var(--red)] transition-all duration-200"
            style={{ width: `${fileUploadPct}%` }}
          />
        </div>
      )}

      {fileUploadError && (
        <div className="p-2.5 rounded-lg border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-xs text-[var(--red)]">
          {fileUploadError}
        </div>
      )}
    </section>
  );

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Clean Top Action Bar */}
      <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onCancel}
            aria-label="Back to products"
            className="w-9 h-9 rounded-xl border border-[var(--line)] hover:border-[var(--red)] bg-[var(--bg)] grid place-items-center text-[var(--ink)] shrink-0 cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-bold text-[var(--ink)] truncate">
              {draft.title || 'New Program'}
            </h2>
            <div className="text-xs text-[var(--mute)] tabular-nums">
              {draft.price <= 0 ? 'Free' : formatPrice(draft.price)} · {draft.published ? 'Published' : 'Draft'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isExisting && (
            <button
              type="button"
              onClick={() => navigate(getProductUrl(draft, products))}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--line)] hover:border-[var(--red)] bg-[var(--bg)] text-xs font-semibold text-[var(--ink)] cursor-pointer transition-colors"
            >
              <Eye className="w-3.5 h-3.5 text-[var(--red)]" />
              <span>Preview</span>
            </button>
          )}
          <button
            type="button"
            onClick={onCancel}
            className="px-3.5 py-2 rounded-xl border border-[var(--line)] hover:bg-[var(--bg)] text-xs font-semibold text-[var(--mute)] cursor-pointer transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 sm:px-5 py-2 rounded-xl bg-[var(--red)] hover:bg-[var(--red-d)] text-white text-xs sm:text-sm font-bold cursor-pointer transition-colors disabled:opacity-60"
          >
            <Check className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save'}</span>
          </button>
        </div>
      </div>

      {/* 2-Column Clean Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_340px] gap-5 items-start">
        <div className="space-y-5 min-w-0">
          {/* 1. Core Details */}
          <section className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-5 space-y-4">
            {/* Compact Format Tabs */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {FORMAT_OPTIONS.map((opt) => {
                const selected = draft.type === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      const nextIsVideo = opt.id === 'course' || opt.id === 'master';
                      const wasVideo = draft.type === 'course' || draft.type === 'master';
                      const nextAllowDownload = nextIsVideo
                        ? false
                        : wasVideo
                          ? true
                          : draft.allowDownload !== false;
                      setDraft({
                        ...draft,
                        type: opt.id,
                        badges: draft.title ? draft.badges : opt.badge,
                        allowDownload: nextAllowDownload,
                        allowOnlineRead: nextIsVideo
                          ? false
                          : nextAllowDownload
                            ? draft.allowOnlineRead === true
                            : true,
                      });
                      if (opt.id === 'ebook' || opt.id === 'template') {
                        setShowDigitalSection(true);
                      }
                    }}
                    className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                      selected
                        ? 'border-[var(--red)] bg-[var(--soft)] text-[var(--red)]'
                        : 'border-[var(--line)] bg-[var(--bg)] text-[var(--mute)] hover:text-[var(--ink)]'
                    }`}
                  >
                    {opt.icon}
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>

            <label className="block text-xs font-semibold space-y-1.5">
              <span>Program Title *</span>
              <input
                required
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                placeholder="কোর্স বা ই-বুকের নাম লিখুন"
                className={inputCls}
              />
            </label>

            <label className="block text-xs font-semibold space-y-1.5">
              <span>Short Summary</span>
              <textarea
                value={draft.desc}
                onChange={(e) => setDraft({ ...draft, desc: e.target.value })}
                placeholder={
                  isVideoFormat
                    ? 'শিক্ষার্থীরা এই প্রোগ্রাম থেকে কী শিখবে...'
                    : 'এই PDF বা ডিজিটাল প্রোডাক্টটির সংক্ষিপ্ত পরিচিতি...'
                }
                className="w-full min-h-[76px] px-3.5 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-sm focus:outline-none focus:border-[var(--red)] transition-colors"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <label className="text-xs font-semibold space-y-1.5">
                <span>Instructor / Author</span>
                <input
                  value={draft.who}
                  onChange={(e) => setDraft({ ...draft, who: e.target.value })}
                  placeholder="সিমান্ত রহমান"
                  className={inputCls}
                />
              </label>

              <label className="text-xs font-semibold space-y-1.5">
                <span>{isVideoFormat ? 'Duration / Pages' : 'Pages / File Size'}</span>
                <input
                  value={draft.size}
                  onChange={(e) => setDraft({ ...draft, size: e.target.value })}
                  placeholder={isVideoFormat ? '১২+ ঘণ্টা ভিডিও' : '১৪৮ পৃষ্ঠা PDF বা 2.5 MB'}
                  className={inputCls}
                />
              </label>
            </div>

            {/* Optional Metadata Toggle */}
            <div>
              <button
                type="button"
                onClick={() => setShowMoreDetails((v) => !v)}
                className="text-xs font-semibold text-[var(--mute)] hover:text-[var(--ink)] inline-flex items-center gap-1 cursor-pointer"
              >
                {showMoreDetails ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                <span>
                  {isVideoFormat
                    ? 'More Options (Badges, Level, Language, Outcomes)'
                    : 'More Options (Badges, Level, Language, Key Highlights)'}
                </span>
              </button>

              {showMoreDetails && (
                <div className="mt-3 pt-3 border-t border-[var(--line)] space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <label className="text-xs font-semibold space-y-1.5">
                      <span>Card Badges</span>
                      <input
                        value={draft.badges}
                        onChange={(e) => setDraft({ ...draft, badges: e.target.value })}
                        placeholder="FULL COURSE, RECORDED"
                        className={inputCls}
                      />
                    </label>
                    <label className="text-xs font-semibold space-y-1.5">
                      <span>Skill Level</span>
                      <input
                        value={draft.level}
                        onChange={(e) => setDraft({ ...draft, level: e.target.value })}
                        placeholder="সব লেভেল"
                        className={inputCls}
                      />
                    </label>
                    <label className="text-xs font-semibold space-y-1.5">
                      <span>Language</span>
                      <input
                        value={draft.lang}
                        onChange={(e) => setDraft({ ...draft, lang: e.target.value })}
                        placeholder="বাংলা"
                        className={inputCls}
                      />
                    </label>
                  </div>

                  <label className="block text-xs font-semibold space-y-1.5">
                    <span>
                      {isVideoFormat
                        ? 'What Students Will Learn (one per line)'
                        : 'Key Highlights / What Is Included (one per line)'}
                    </span>
                    <textarea
                      value={outText}
                      onChange={(e) => setOutText(e.target.value)}
                      placeholder="প্রতি লাইনে একটি করে পয়েন্ট লিখুন..."
                      className="w-full min-h-[76px] px-3.5 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-sm focus:outline-none focus:border-[var(--red)] transition-colors"
                    />
                  </label>
                </div>
              )}
            </div>
          </section>

          {/* 2. Prioritized Order: Modules for Video Courses, Dedicated eBook/PDF Details + File Upload for eBook/Template */}
          {isVideoFormat ? (
            curriculumBlock
          ) : (
            <div className="space-y-5">
              {ebookContentBlock}
              {digitalFileBlock}
            </div>
          )}

          {/* 3. Pricing */}
          <section className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-bold text-sm sm:text-base text-[var(--ink)]">Pricing</h3>

              <button
                type="button"
                role="switch"
                aria-checked={draft.price <= 0}
                onClick={() => {
                  if (draft.price <= 0) {
                    setDraft({ ...draft, price: prevPaidPrice > 0 ? prevPaidPrice : 999 });
                  } else {
                    setPrevPaidPrice(draft.price);
                    setDraft({ ...draft, price: 0 });
                  }
                }}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                  draft.price <= 0
                    ? 'border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                    : 'border-[var(--line)] bg-[var(--bg)] text-[var(--ink)]'
                }`}
              >
                <span
                  className={`w-7 h-4 rounded-full relative transition-colors ${
                    draft.price <= 0 ? 'bg-emerald-600' : 'bg-neutral-300 dark:bg-neutral-700'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 w-3 h-3 rounded-full bg-white transition-transform ${
                      draft.price <= 0 ? 'translate-x-3.5' : 'translate-x-0.5'
                    }`}
                  />
                </span>
                <span>Free Access</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <label className="text-xs font-semibold space-y-1.5">
                <span>Sale Price ({site.cur})</span>
                <input
                  type="number"
                  min={0}
                  required
                  disabled={draft.price <= 0}
                  value={draft.price}
                  onChange={(e) => {
                    const v = Math.max(0, Number(e.target.value) || 0);
                    if (v > 0) setPrevPaidPrice(v);
                    setDraft({ ...draft, price: v });
                  }}
                  className={`${inputCls} tabular-nums font-semibold ${draft.price <= 0 ? 'opacity-60' : ''}`}
                />
              </label>

              <label className="text-xs font-semibold space-y-1.5">
                <span>Regular Price (optional)</span>
                <input
                  type="number"
                  min={0}
                  value={draft.oldPrice ?? ''}
                  onChange={(e) =>
                    setDraft({ ...draft, oldPrice: e.target.value ? Number(e.target.value) : null })
                  }
                  placeholder="e.g. 3499"
                  className={`${inputCls} tabular-nums`}
                />
              </label>

              <div className="text-xs font-semibold space-y-1.5">
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-[var(--red)]" /> Offer Timer
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setDraft({ ...draft, offerEnd: Date.now() + 3 * 86400 * 1000 })}
                    className="flex-1 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-xs font-semibold hover:border-[var(--red)] cursor-pointer"
                  >
                    +3d
                  </button>
                  <button
                    type="button"
                    onClick={() => setDraft({ ...draft, offerEnd: Date.now() + 7 * 86400 * 1000 })}
                    className="flex-1 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-xs font-semibold hover:border-[var(--red)] cursor-pointer"
                  >
                    +7d
                  </button>
                  <button
                    type="button"
                    onClick={() => setDraft({ ...draft, offerEnd: null })}
                    className="px-3 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-xs text-[var(--mute)] hover:text-[var(--ink)] cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* 4. Product FAQ Accordion (No downloadable files on Courses) */}

          {/* Product FAQ (Clean Toggleable Section) */}
          <section className="bg-[var(--card)] border border-[var(--line)] rounded-2xl overflow-hidden">
            <button
              type="button"
              onClick={() => setShowFaqSection((v) => !v)}
              className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                <HelpCircle className="w-4 h-4 text-[var(--red)]" />
                <span className="font-bold text-sm text-[var(--ink)]">
                  Product FAQ ({draft.faq.length})
                </span>
              </div>
              {showFaqSection ? (
                <ChevronDown className="w-4 h-4 text-[var(--mute)]" />
              ) : (
                <ChevronRight className="w-4 h-4 text-[var(--mute)]" />
              )}
            </button>

            {showFaqSection && (
              <div className="px-5 pb-5 pt-2 border-t border-[var(--line)] space-y-3">
                <div className="flex flex-wrap items-center justify-end gap-2">
                  {site.faq.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          faq: [...draft.faq, ...site.faq.slice(0, 3).map((item) => ({ ...item }))],
                        })
                      }
                      className="px-3 py-1.5 rounded-lg border border-[var(--line)] bg-[var(--bg)] hover:border-[var(--red)] text-xs font-semibold cursor-pointer"
                    >
                      + Default FAQs
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setDraft({ ...draft, faq: [...draft.faq, { q: '', a: '' }] })}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--red)] text-white text-xs font-semibold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add FAQ</span>
                  </button>
                </div>

                {draft.faq.map((f, fIdx) => (
                  <div key={fIdx} className="p-3.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[var(--mute)] tabular-nums">
                        FAQ #{fIdx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft({ ...draft, faq: draft.faq.filter((_, i) => i !== fIdx) })
                        }
                        aria-label="Delete FAQ"
                        className="p-1 text-[var(--red)] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <input
                      value={f.q}
                      onChange={(e) => {
                        const next = [...draft.faq];
                        next[fIdx] = { ...next[fIdx], q: e.target.value };
                        setDraft({ ...draft, faq: next });
                      }}
                      placeholder="Question"
                      className="w-full px-3 py-2 rounded-lg border border-[var(--line)] bg-[var(--card)] text-xs sm:text-sm font-medium focus:outline-none focus:border-[var(--red)]"
                    />
                    <textarea
                      value={f.a}
                      onChange={(e) => {
                        const next = [...draft.faq];
                        next[fIdx] = { ...next[fIdx], a: e.target.value };
                        setDraft({ ...draft, faq: next });
                      }}
                      placeholder="Answer"
                      className="w-full min-h-[58px] px-3 py-2 rounded-lg border border-[var(--line)] bg-[var(--card)] text-xs sm:text-sm focus:outline-none focus:border-[var(--red)]"
                    />
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Sticky Sidebar */}
        <aside className="space-y-4 xl:sticky xl:top-20">
          {/* Cover Thumbnail */}
          <section className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-4 space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--ink)]">
                <ImageIcon className="w-4 h-4 text-[var(--red)]" />
                <span>Thumbnail</span>
              </span>
              <span className="text-[11px] text-[var(--mute)] tabular-nums">
                {thumbMeta ? `${thumbMeta} HD` : '16:9 HD'}
              </span>
            </div>

            <label
              onDragOver={(e) => {
                e.preventDefault();
                setThumbDragOver(true);
              }}
              onDragLeave={() => setThumbDragOver(false)}
              onDrop={async (e) => {
                e.preventDefault();
                setThumbDragOver(false);
                const file = e.dataTransfer.files?.[0];
                if (file) await handleThumbnailFile(file);
              }}
              className={`group relative block aspect-[16/10] rounded-xl overflow-hidden border cursor-pointer transition-all bg-neutral-900 ${
                thumbDragOver
                  ? 'border-[var(--red)] ring-2 ring-[var(--red)]/30'
                  : 'border-[var(--line)] hover:border-[var(--red)]'
              }`}
            >
              {!thumbBroken && draft.img ? (
                <img
                  src={draft.img}
                  alt={draft.title || 'Cover thumbnail'}
                  referrerPolicy="no-referrer"
                  onError={() => setThumbBroken(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-neutral-900 p-4 flex items-end text-white text-xs font-bold">
                  {draft.title || 'Upload image'}
                </div>
              )}

              <div
                className={`absolute inset-0 bg-black/50 transition-opacity flex flex-col items-center justify-center gap-1 text-white text-xs font-semibold ${
                  thumbOptimizing ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                }`}
              >
                <Upload className="w-4 h-4" />
                <span>{thumbOptimizing ? 'Optimizing HD...' : 'Upload HD Cover'}</span>
              </div>

              <input
                type="file"
                accept="image/*"
                disabled={thumbOptimizing}
                className="hidden"
                onChange={async (e) => {
                  const inputEl = e.currentTarget;
                  const file = inputEl.files?.[0];
                  inputEl.value = '';
                  if (file) await handleThumbnailFile(file);
                }}
              />
            </label>

            <input
              value={draft.img?.startsWith('data:') ? '' : draft.img || ''}
              onChange={(e) => {
                setThumbBroken(false);
                setThumbMeta('');
                setDraft({ ...draft, img: e.target.value });
              }}
              placeholder="Or paste image URL..."
              className="w-full px-3 py-2 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-xs focus:outline-none focus:border-[var(--red)]"
            />

            <div className="grid grid-cols-6 gap-1.5">
              {QUICK_COVERS.map((presetUrl, pIdx) => (
                <button
                  key={pIdx}
                  type="button"
                  onClick={() => {
                    setThumbBroken(false);
                    setDraft({ ...draft, img: presetUrl });
                  }}
                  aria-label={`Cover preset ${pIdx + 1}`}
                  className={`aspect-square rounded-lg overflow-hidden border-2 cursor-pointer ${
                    draft.img === presetUrl ? 'border-[var(--red)]' : 'border-transparent hover:border-[var(--line)]'
                  }`}
                >
                  <img
                    src={presetUrl}
                    alt={`Preset ${pIdx + 1}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          </section>

          {/* Publish Status */}
          <section className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-4 space-y-3">
            <label className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[var(--line)] bg-[var(--bg)] cursor-pointer">
              <div>
                <div className="text-xs font-bold text-[var(--ink)]">
                  {draft.published ? 'Published' : 'Draft'}
                </div>
                <div className="text-[11px] text-[var(--mute)]">
                  {draft.published ? 'Live on storefront' : 'Hidden from visitors'}
                </div>
              </div>
              <input
                type="checkbox"
                checked={draft.published}
                onChange={(e) => setDraft({ ...draft, published: e.target.checked })}
                className="w-4 h-4 accent-[var(--red)]"
              />
            </label>

            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 rounded-xl bg-[var(--red)] hover:bg-[var(--red-d)] text-white text-sm font-bold cursor-pointer transition-colors disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Product'}
            </button>
          </section>
        </aside>
      </div>
    </form>
  );
};
