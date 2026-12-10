import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Clock,
  Lock,
  Maximize,
  Minimize,
  Pause,
  Play,
  PlayCircle,
  RotateCcw,
  RotateCw,
  ShieldCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { parseVideoSource } from '../utils/media';

interface VideoPlayerProps {
  videoUrl?: string;
  posterUrl?: string;
  title: string;
  summary?: string;
  duration?: number;
  courseTitle?: string;
  progressPct?: number;
  requireAuth?: boolean;
  isAuthenticated?: boolean;
  hasAccess?: boolean;
  loadingVideo?: boolean;
  studentName?: string;
  studentId?: string;
  onRequireLogin?: () => void;
  onRequirePurchase?: () => void;
}

interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  mute: () => void;
  unMute: () => void;
  isMuted: () => boolean;
  setVolume: (volume: number) => void;
  setPlaybackRate: (rate: number) => void;
  getPlayerState: () => number;
  destroy: () => void;
}

interface YTNamespace {
  Player: new (
    element: HTMLElement | string,
    options: {
      host?: string;
      videoId?: string;
      width?: string | number;
      height?: string | number;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (event: { target: YTPlayerInstance }) => void;
        onStateChange?: (event: { data: number; target: YTPlayerInstance }) => void;
        onError?: (event: { data: number }) => void;
      };
    }
  ) => YTPlayerInstance;
  PlayerState?: {
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
    BUFFERING: number;
    CUED: number;
  };
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<YTNamespace> | null = null;

function loadYouTubeIframeApi(): Promise<YTNamespace> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Window not available'));
  }
  if (window.YT && typeof window.YT.Player === 'function') {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<YTNamespace>((resolve, reject) => {
    const prevCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prevCallback?.();
      if (window.YT && typeof window.YT.Player === 'function') {
        resolve(window.YT);
      } else {
        ytApiPromise = null;
        reject(new Error('YouTube Player API failed to initialize'));
      }
    };

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src*="youtube.com/iframe_api"]'
    );
    if (!existingScript) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = () => {
        ytApiPromise = null;
        reject(new Error('Failed to load YouTube Player API'));
      };
      document.head.appendChild(script);
    }
  });

  return ytApiPromise;
}

const WATERMARK_POSITIONS = [
  { top: '12%', left: '8%' },
  { top: '64%', left: '54%' },
  { top: '20%', left: '56%' },
  { top: '66%', left: '10%' },
  { top: '42%', left: '32%' },
  { top: '14%', left: '34%' },
];

const PLAYBACK_SPEEDS = [0.75, 1, 1.25, 1.5, 2];

function formatClock(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '00:00';
  const total = Math.floor(sec);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const VideoPlayer: React.FC<VideoPlayerProps> = ({
  videoUrl,
  posterUrl,
  title,
  summary,
  duration,
  courseTitle,
  progressPct,
  requireAuth = false,
  isAuthenticated = false,
  hasAccess = false,
  loadingVideo = false,
  studentName,
  studentId,
  onRequireLogin,
  onRequirePurchase,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const ytMountRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);
  const htmlVideoRef = useRef<HTMLVideoElement | null>(null);
  const hideChromeTimerRef = useRef<number | null>(null);

  const [wmIndex, setWmIndex] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [ytVisualReady, setYtVisualReady] = useState(false);
  const [maskTopBrand, setMaskTopBrand] = useState(false);
  const [ytReady, setYtReady] = useState(false);
  const [ytError, setYtError] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [totalTime, setTotalTime] = useState((duration || 0) * 60);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(90);
  const [speedIdx, setSpeedIdx] = useState(1);
  const [securityWarning, setSecurityWarning] = useState<string | null>(null);
  const warningTimerRef = useRef<number | null>(null);

  const accessAllowed = !requireAuth || (isAuthenticated && hasAccess);
  const parsed = useMemo(
    () => (accessAllowed ? parseVideoSource(videoUrl) : { kind: 'none' as const, src: '' }),
    [accessAllowed, videoUrl]
  );

  // Move dynamic watermark smoothly every 6 seconds to prevent screen-crop sharing
  useEffect(() => {
    const id = window.setInterval(() => {
      setWmIndex((prev) => (prev + 1) % WATERMARK_POSITIONS.length);
    }, 6000);
    return () => window.clearInterval(id);
  }, []);

  // Track Fullscreen on the outer container so Dynamic Watermark stays visible even in fullscreen
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement === containerRef.current));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const triggerTopChromeMask = useCallback(() => {
    setMaskTopBrand(true);
    if (hideChromeTimerRef.current) window.clearTimeout(hideChromeTimerRef.current);
    hideChromeTimerRef.current = window.setTimeout(() => {
      setMaskTopBrand(false);
    }, 4800);
  }, []);

  useEffect(() => {
    return () => {
      if (hideChromeTimerRef.current) window.clearTimeout(hideChromeTimerRef.current);
    };
  }, []);

  // Hold opaque curtain during YouTube's ~1.2s startup animation so YT logo, copy-link, and center icon never flash
  useEffect(() => {
    if (!isPlaying || !hasStarted) {
      setYtVisualReady(false);
      return;
    }
    const timer = window.setTimeout(() => setYtVisualReady(true), 1250);
    return () => window.clearTimeout(timer);
  }, [isPlaying, hasStarted]);

  const pauseForSecurityNotice = useCallback((msg: string) => {
    if (ytPlayerRef.current) {
      try {
        ytPlayerRef.current.pauseVideo();
      } catch {
        // ignore
      }
    }
    if (htmlVideoRef.current && !htmlVideoRef.current.paused) {
      htmlVideoRef.current.pause();
    }
    setIsPlaying(false);
    setSecurityWarning(msg);
    if (warningTimerRef.current) window.clearTimeout(warningTimerRef.current);
    warningTimerRef.current = window.setTimeout(() => {
      setSecurityWarning(null);
    }, 4500);
  }, []);

  useEffect(() => {
    return () => {
      if (warningTimerRef.current) window.clearTimeout(warningTimerRef.current);
    };
  }, []);

  // Deter Inspect / View-Source / Save shortcuts and pause playback if docked DevTools opens (top-level window only)
  useEffect(() => {
    if (!requireAuth || !accessAllowed || parsed.kind === 'none') return;

    const onWindowKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const mod = e.ctrlKey || e.metaKey;
      const isDevShortcut =
        e.key === 'F12' ||
        (mod && e.shiftKey && ['i', 'j', 'c', 'k'].includes(key)) ||
        (mod && ['u', 's'].includes(key));

      if (isDevShortcut) {
        e.preventDefault();
        e.stopPropagation();
        pauseForSecurityNotice('সুরক্ষিত ভিডিও চলাকালীন Inspect বা Save শর্টকাট অনুমোদিত নয়।');
      }
    };

    window.addEventListener('keydown', onWindowKeyDown, true);

    let devToolsPoll: number | null = null;
    if (window.self === window.top) {
      const baseDpr = window.devicePixelRatio || 1;
      const baseWidthGap = Math.max(0, window.outerWidth - window.innerWidth);
      const baseHeightGap = Math.max(0, window.outerHeight - window.innerHeight);

      devToolsPoll = window.setInterval(() => {
        if (!isPlaying) return;
        const currentDpr = window.devicePixelRatio || 1;
        if (Math.abs(currentDpr - baseDpr) > 0.05) return;
        const widthGap = window.outerWidth - window.innerWidth;
        const heightGap = window.outerHeight - window.innerHeight;
        if (widthGap - baseWidthGap > 210 || heightGap - baseHeightGap > 230) {
          pauseForSecurityNotice('Developer Tools খোলা থাকায় সুরক্ষিত ভিডিও প্লেব্যাক সাময়িকভাবে পজ করা হয়েছে।');
        }
      }, 1500);
    }

    return () => {
      window.removeEventListener('keydown', onWindowKeyDown, true);
      if (devToolsPoll !== null) window.clearInterval(devToolsPoll);
    };
  }, [requireAuth, accessAllowed, parsed.kind, isPlaying, pauseForSecurityNotice]);

  // Initialize / update YouTube Unlisted IFrame API player cleanly
  useEffect(() => {
    setIsPlaying(false);
    setHasStarted(false);
    setYtVisualReady(false);
    setCurrentTime(0);
    setTotalTime((duration || 0) * 60);
    setYtError(null);
    setYtReady(false);
    setMaskTopBrand(false);

    if (!accessAllowed || parsed.kind !== 'youtube' || !parsed.videoId) {
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch {
          // ignore
        }
        ytPlayerRef.current = null;
      }
      return;
    }

    let cancelled = false;
    const targetVideoId = parsed.videoId;

    loadYouTubeIframeApi()
      .then((YT) => {
        if (cancelled || !ytMountRef.current) return;

        if (ytPlayerRef.current) {
          try {
            ytPlayerRef.current.destroy();
          } catch {
            // ignore
          }
          ytPlayerRef.current = null;
        }

        // Fresh mount element for each video source
        ytMountRef.current.replaceChildren();
        const hostEl = document.createElement('div');
        hostEl.className = 'w-full h-full';
        ytMountRef.current.appendChild(hostEl);

        ytPlayerRef.current = new YT.Player(hostEl, {
          host: 'https://www.youtube-nocookie.com',
          videoId: targetVideoId,
          width: '100%',
          height: '100%',
          playerVars: {
            autoplay: 0,
            controls: 0,
            disablekb: 1,
            fs: 0,
            iv_load_policy: 3,
            modestbranding: 1,
            rel: 0,
            playsinline: 1,
            origin: window.location.origin,
          },
          events: {
            onReady: (ev) => {
              if (cancelled) return;
              setYtReady(true);
              const d = ev.target.getDuration?.() || 0;
              if (d > 0) setTotalTime(d);
              ev.target.setPlaybackRate?.(PLAYBACK_SPEEDS[speedIdx] || 1);
            },
            onStateChange: (ev) => {
              if (cancelled) return;
              const state = ev.data;
              if (state === 1) {
                setIsPlaying(true);
                setHasStarted(true);
                triggerTopChromeMask();
                const d = ev.target.getDuration?.() || 0;
                if (d > 0) setTotalTime(d);
              } else if (state === 2) {
                setIsPlaying(false);
              } else if (state === 0) {
                setIsPlaying(false);
                setHasStarted(false);
              } else if (state === 3) {
                triggerTopChromeMask();
              }
            },
            onError: (ev) => {
              if (cancelled) return;
              if (ev.data === 101 || ev.data === 150) {
                setYtError('এই Unlisted ভিডিওটির এম্বেড (Embedding) YouTube Studio থেকে চালু করতে হবে।');
              } else {
                setYtError('ভিডিওটি লোড করা যায়নি। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।');
              }
            },
          },
        });
      })
      .catch(() => {
        if (!cancelled) {
          setYtError('ভিডিও প্লেয়ার লোড করতে সমস্যা হয়েছে। ইন্টারনেট সংযোগ পরীক্ষা করুন।');
        }
      });

    return () => {
      cancelled = true;
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch {
          // ignore
        }
        ytPlayerRef.current = null;
      }
    };
  }, [accessAllowed, parsed.kind, parsed.videoId, duration, triggerTopChromeMask]);

  // Poll YouTube player timestamp smoothly while playing
  useEffect(() => {
    if (parsed.kind !== 'youtube' || !ytReady || !isPlaying) return;
    const id = window.setInterval(() => {
      const p = ytPlayerRef.current;
      if (!p) return;
      const cur = p.getCurrentTime?.() || 0;
      const dur = p.getDuration?.() || 0;
      setCurrentTime(cur);
      if (dur > 0) setTotalTime(dur);
    }, 300);
    return () => window.clearInterval(id);
  }, [parsed.kind, ytReady, isPlaying]);

  const togglePlayPause = useCallback(() => {
    if (parsed.kind === 'youtube') {
      const p = ytPlayerRef.current;
      if (!p || !ytReady) return;
      if (isPlaying) {
        p.pauseVideo();
      } else {
        setHasStarted(true);
        triggerTopChromeMask();
        p.playVideo();
      }
    } else if (parsed.kind === 'video' && htmlVideoRef.current) {
      if (htmlVideoRef.current.paused) {
        setHasStarted(true);
        htmlVideoRef.current.play();
      } else {
        htmlVideoRef.current.pause();
      }
    }
  }, [parsed.kind, ytReady, isPlaying, triggerTopChromeMask]);

  const seekBy = useCallback(
    (deltaSec: number) => {
      if (parsed.kind === 'youtube' && ytPlayerRef.current && ytReady) {
        const next = Math.max(0, Math.min(totalTime || 99999, currentTime + deltaSec));
        ytPlayerRef.current.seekTo(next, true);
        setCurrentTime(next);
      } else if (parsed.kind === 'video' && htmlVideoRef.current) {
        const next = Math.max(
          0,
          Math.min(htmlVideoRef.current.duration || 99999, htmlVideoRef.current.currentTime + deltaSec)
        );
        htmlVideoRef.current.currentTime = next;
        setCurrentTime(next);
      }
    },
    [parsed.kind, ytReady, totalTime, currentTime]
  );

  const handleSeekInput = useCallback(
    (nextSec: number) => {
      setCurrentTime(nextSec);
      if (parsed.kind === 'youtube' && ytPlayerRef.current && ytReady) {
        ytPlayerRef.current.seekTo(nextSec, true);
      } else if (parsed.kind === 'video' && htmlVideoRef.current) {
        htmlVideoRef.current.currentTime = nextSec;
      }
    },
    [parsed.kind, ytReady]
  );

  const toggleMute = useCallback(() => {
    if (parsed.kind === 'youtube' && ytPlayerRef.current && ytReady) {
      if (muted) {
        ytPlayerRef.current.unMute();
        ytPlayerRef.current.setVolume(volume || 90);
        setMuted(false);
      } else {
        ytPlayerRef.current.mute();
        setMuted(true);
      }
    } else if (parsed.kind === 'video' && htmlVideoRef.current) {
      htmlVideoRef.current.muted = !muted;
      setMuted(!muted);
    }
  }, [parsed.kind, ytReady, muted, volume]);

  const cyclePlaybackSpeed = useCallback(() => {
    const nextIdx = (speedIdx + 1) % PLAYBACK_SPEEDS.length;
    const rate = PLAYBACK_SPEEDS[nextIdx];
    setSpeedIdx(nextIdx);
    if (parsed.kind === 'youtube' && ytPlayerRef.current && ytReady) {
      ytPlayerRef.current.setPlaybackRate(rate);
    } else if (parsed.kind === 'video' && htmlVideoRef.current) {
      htmlVideoRef.current.playbackRate = rate;
    }
  }, [speedIdx, parsed.kind, ytReady]);

  const toggleFullscreen = useCallback(async () => {
    const el = containerRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement === el) {
        await document.exitFullscreen();
      } else {
        await el.requestFullscreen();
      }
    } catch {
      // ignore if fullscreen denied
    }
  }, []);

  const handleGuardKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if ((e.ctrlKey || e.metaKey) && ['s', 'u', 'c', 'p'].includes(e.key.toLowerCase())) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (e.key === ' ' && (parsed.kind === 'youtube' || parsed.kind === 'video')) {
      e.preventDefault();
      togglePlayPause();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      seekBy(10);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      seekBy(-10);
    }
  };

  const wmPos = WATERMARK_POSITIONS[wmIndex];

  const renderDynamicWatermark = () => (
    <div className="pointer-events-none select-none absolute inset-0 z-20 overflow-hidden">
      {/* Moving LearnBiz Academy Brand Watermark */}
      <div
        className="absolute transition-all duration-1000 ease-in-out px-3 py-1 rounded-lg bg-black/45 border border-white/15 backdrop-blur-[2px] text-white/80 text-[11px] sm:text-xs font-semibold tracking-wide shadow-sm flex items-center gap-2 whitespace-nowrap"
        style={{ top: wmPos.top, left: wmPos.left }}
      >
        <span className="w-1.5 h-1.5 rounded-full bg-[var(--red)] shrink-0" />
        <span>LearnBiz Academy</span>
      </div>

      {securityWarning && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-xl bg-rose-950/95 border border-rose-500/40 text-rose-100 text-[11px] font-semibold shadow-lg text-center max-w-[90%]">
          {securityWarning}
        </div>
      )}
    </div>
  );

  // 1. Login Gate
  if (requireAuth && !isAuthenticated) {
    return (
      <div
        onContextMenu={(e) => e.preventDefault()}
        className="aspect-video w-full bg-[#121216] text-white p-6 flex flex-col items-center justify-center text-center space-y-4 select-none"
      >
        <div className="w-14 h-14 rounded-2xl bg-[var(--red)]/15 border border-[var(--red)]/35 text-[var(--red)] grid place-items-center">
          <Lock className="w-7 h-7" />
        </div>
        <div className="space-y-1.5 max-w-md">
          <h3 className="text-base sm:text-lg font-bold">স্টুডেন্ট লগইন প্রয়োজন</h3>
          <p className="text-xs sm:text-sm text-neutral-400">
            নিরাপদ কোর্স ভিডিও দেখতে আপনার স্টুডেন্ট অ্যাকাউন্টে লগইন করুন।
          </p>
        </div>
        {onRequireLogin && (
          <button
            type="button"
            onClick={onRequireLogin}
            className="px-5 py-2.5 rounded-xl bg-[var(--red)] hover:bg-[var(--red-d)] text-white text-xs sm:text-sm font-semibold cursor-pointer"
          >
            লগইন করুন
          </button>
        )}
      </div>
    );
  }

  // 2. Course Purchase / Active Enrollment Verification Gate
  if (requireAuth && !hasAccess) {
    return (
      <div
        onContextMenu={(e) => e.preventDefault()}
        className="aspect-video w-full bg-[#121216] text-white p-6 flex flex-col items-center justify-center text-center space-y-4 select-none"
      >
        <div className="w-14 h-14 rounded-2xl bg-[var(--red)]/15 border border-[var(--red)]/35 text-[var(--red)] grid place-items-center">
          <ShieldCheck className="w-7 h-7" />
        </div>
        <div className="space-y-1.5 max-w-md">
          <h3 className="text-base sm:text-lg font-bold">কোর্স পারচেজ যাচাই হয়নি</h3>
          <p className="text-xs sm:text-sm text-neutral-400">
            এই লেসনের ভিডিওটি শুধুমাত্র কোর্স ক্রয়কৃত ও ভেরিফাইড শিক্ষার্থীদের জন্য সংরক্ষিত।
          </p>
        </div>
        {onRequirePurchase && (
          <button
            type="button"
            onClick={onRequirePurchase}
            className="px-5 py-2.5 rounded-xl bg-[var(--red)] hover:bg-[var(--red-d)] text-white text-xs sm:text-sm font-semibold cursor-pointer"
          >
            কোর্সে এনরোল করুন
          </button>
        )}
      </div>
    );
  }

  // 3. Loading State while checking vault / playback session
  if (loadingVideo) {
    return (
      <div className="aspect-video w-full bg-[#121216] text-white flex flex-col items-center justify-center gap-3 select-none">
        <div className="w-9 h-9 rounded-full border-2 border-[var(--red)]/30 border-t-[var(--red)] animate-spin" />
        <span className="text-xs text-neutral-400">নিরাপদ ভিডিও স্ট্রিম লোড হচ্ছে...</span>
      </div>
    );
  }

  const renderCustomControlBar = (isHtml5: boolean) => {
    const progressRatio = totalTime > 0 ? Math.min(100, (currentTime / totalTime) * 100) : 0;
    return (
      <div
        onClick={(e) => e.stopPropagation()}
        onContextMenu={(e) => e.preventDefault()}
        className={`absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-[#0b0b0f] from-65% via-[#0b0b0f]/95 to-transparent px-3 sm:px-4 pt-8 pb-2.5 text-white transition-opacity duration-200 ${
          !isPlaying || !hasStarted ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'
        }`}
      >
        {/* Seek Bar */}
        <div className="flex items-center gap-2.5 mb-2">
          <input
            type="range"
            min={0}
            max={Math.max(1, totalTime)}
            step={1}
            value={Math.min(currentTime, Math.max(1, totalTime))}
            onChange={(e) => handleSeekInput(Number(e.target.value))}
            aria-label="Seek video"
            className="w-full h-1.5 rounded-full appearance-none cursor-pointer accent-[var(--red)]"
            style={{
              background: `linear-gradient(to right, var(--red) ${progressRatio}%, rgba(255,255,255,0.24) ${progressRatio}%)`,
            }}
          />
        </div>

        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 sm:gap-2.5">
            <button
              type="button"
              onClick={togglePlayPause}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-white" />}
            </button>

            <button
              type="button"
              onClick={() => seekBy(-10)}
              aria-label="Rewind 10 seconds"
              className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer hidden sm:inline-flex items-center gap-0.5 text-[11px]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>10</span>
            </button>

            <button
              type="button"
              onClick={() => seekBy(10)}
              aria-label="Forward 10 seconds"
              className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer hidden sm:inline-flex items-center gap-0.5 text-[11px]"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>10</span>
            </button>

            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? 'Unmute' : 'Mute'}
              className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <input
              type="range"
              min={0}
              max={100}
              value={muted ? 0 : volume}
              onChange={(e) => {
                const v = Number(e.target.value);
                setVolume(v);
                if (isHtml5 && htmlVideoRef.current) {
                  htmlVideoRef.current.volume = v / 100;
                  htmlVideoRef.current.muted = v === 0;
                  setMuted(v === 0);
                } else if (v === 0) {
                  setMuted(true);
                  ytPlayerRef.current?.mute();
                } else {
                  setMuted(false);
                  ytPlayerRef.current?.unMute();
                  ytPlayerRef.current?.setVolume(v);
                }
              }}
              aria-label="Volume"
              className="w-16 h-1 hidden md:block accent-white cursor-pointer"
            />

            <span className="font-mono-num text-[11px] text-neutral-300 tabular-nums ml-1">
              {formatClock(currentTime)} / {formatClock(totalTime)}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={cyclePlaybackSpeed}
              aria-label="Playback speed"
              className="px-2 py-1 rounded-md bg-white/10 hover:bg-white/20 text-[11px] font-bold tabular-nums cursor-pointer"
            >
              {PLAYBACK_SPEEDS[speedIdx]}x
            </button>

            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
              className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
            >
              {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>
    );
  };

  const renderOpaqueCinemaCurtain = () => (
    <div
      onClick={togglePlayPause}
      onContextMenu={(e) => e.preventDefault()}
      className="absolute inset-0 z-[15] bg-[#0b0b0f] flex flex-col items-center justify-center p-5 text-center text-white cursor-pointer overflow-hidden"
    >
      {posterUrl && (
        <img
          src={posterUrl}
          alt={title}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-20 scale-105 blur-[2px] pointer-events-none select-none"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/65 to-black/80 pointer-events-none" />

      <div className="relative z-10 flex flex-col items-center">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            togglePlayPause();
          }}
          aria-label={isPlaying ? 'Pause video' : 'Play video'}
          className="w-16 h-16 rounded-full bg-[var(--red)] hover:bg-[var(--red-d)] text-white grid place-items-center shadow-2xl transition-transform hover:scale-105 cursor-pointer relative"
        >
          {isPlaying && hasStarted ? (
            <div className="w-7 h-7 rounded-full border-2 border-white/30 border-t-white animate-spin" />
          ) : (
            <Play className="w-7 h-7 fill-white ml-0.5" />
          )}
        </button>
        <div className="mt-3 max-w-md space-y-1">
          <div className="text-sm sm:text-base font-bold line-clamp-2">{title}</div>
          <div className="text-[11px] text-neutral-300 flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>
              {isPlaying && hasStarted
                ? 'নিরাপদ ভিডিও স্ট্রিম চালু হচ্ছে...'
                : 'LearnBiz Academy · Protected Stream'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );

  // 4. Protected YouTube Unlisted Embedded Player (Zero Download, Zero Share, Zero Visible YouTube UI)
  if (parsed.kind === 'youtube' && parsed.videoId) {
    const showCurtain = (!hasStarted || !isPlaying || !ytVisualReady) && !ytError;

    return (
      <div
        ref={containerRef}
        tabIndex={0}
        onKeyDown={handleGuardKeyDown}
        onContextMenu={(e) => e.preventDefault()}
        onDragStart={(e) => e.preventDefault()}
        className="aspect-video w-full bg-[#0b0b0f] relative overflow-hidden select-none group focus:outline-none"
      >
        {/* Hidden via opacity-0 until startup overlays clear so YouTube logo/title/copy-link never flash */}
        <div
          ref={ytMountRef}
          className={`w-full h-full pointer-events-none transition-opacity duration-300 ${
            ytVisualReady && isPlaying && hasStarted ? 'opacity-100' : 'opacity-0'
          }`}
          aria-hidden="true"
        />

        {/* Solid Top Chrome Mask hiding YouTube title/avatar during fade-in after play/seek */}
        <div
          className={`pointer-events-none absolute inset-x-0 top-0 z-[12] transition-opacity duration-500 ${
            maskTopBrand || !isPlaying ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <div className="h-20 bg-[#0b0b0f]" />
          <div className="h-8 bg-gradient-to-b from-[#0b0b0f] to-transparent" />
        </div>

        {/* Bottom-Left Mask hiding YT copy-link circle during startup/seek fade */}
        {isPlaying && hasStarted && maskTopBrand && (
          <div className="pointer-events-none absolute bottom-1.5 left-1.5 w-20 h-16 rounded-xl bg-gradient-to-tr from-[#0b0b0f] via-[#0b0b0f]/95 to-transparent z-[14]" />
        )}

        {/* Bottom-Right Shield completely covering YouTube corner wordmark when control bar auto-hides */}
        {isPlaying && hasStarted && ytVisualReady && (
          <div
            className={`pointer-events-none absolute bottom-1.5 right-1.5 z-[14] px-3.5 rounded-xl bg-[#0b0b0f] border border-white/10 flex items-center justify-center gap-1.5 text-[11px] font-semibold text-white/85 tracking-wide transition-all ${
              maskTopBrand ? 'min-w-[190px] h-14' : 'min-w-[172px] h-11'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>LearnBiz Stream</span>
          </div>
        )}

        {/* Transparent Click & Right-Click Shield blocking YT Watch/Share/Copy Link */}
        <div
          onClick={togglePlayPause}
          onDoubleClick={toggleFullscreen}
          onContextMenu={(e) => e.preventDefault()}
          className="absolute inset-0 z-10 cursor-pointer"
        />

        {/* 100% Opaque Poster Curtain hiding YouTube's pre-play / startup / paused / ended screens */}
        {showCurtain && renderOpaqueCinemaCurtain()}

        {/* Embed Error Fallback */}
        {ytError && (
          <div className="absolute inset-0 z-30 bg-[#121216]/95 p-6 flex flex-col items-center justify-center text-center text-white space-y-2">
            <Lock className="w-8 h-8 text-[var(--red)]" />
            <div className="text-sm font-bold">{title}</div>
            <p className="text-xs text-neutral-300 max-w-md">{ytError}</p>
          </div>
        )}

        {/* Dynamic Student Name + Student ID Watermark */}
        {renderDynamicWatermark()}

        {/* Custom LearnBiz Control Bar */}
        {renderCustomControlBar(false)}
      </div>
    );
  }

  // 5. Protected External Embed (Bunny Stream, Cloudflare Stream, Vimeo Private, Drive)
  if (parsed.kind === 'vimeo' || parsed.kind === 'gdrive' || parsed.kind === 'iframe') {
    return (
      <div
        ref={containerRef}
        tabIndex={0}
        onKeyDown={handleGuardKeyDown}
        onContextMenu={(e) => e.preventDefault()}
        onDragStart={(e) => e.preventDefault()}
        className="aspect-video w-full bg-[#0b0b0f] relative overflow-hidden select-none group focus:outline-none"
      >
        <iframe
          src={parsed.src}
          title={title}
          className="w-full h-full border-0"
          allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture"
          referrerPolicy="strict-origin-when-cross-origin"
        />
        {/* Block Google Drive top-right Pop-out button so direct Drive tab doesn't open */}
        {parsed.kind === 'gdrive' && (
          <div
            onClick={(e) => e.stopPropagation()}
            onContextMenu={(e) => e.preventDefault()}
            title="LearnBiz Protected Stream"
            className="absolute top-2 right-2 w-14 h-12 rounded-lg bg-[#0b0b0f]/95 border border-white/10 z-[25] grid place-items-center text-white/75"
          >
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
          </div>
        )}
        {renderDynamicWatermark()}
        <button
          type="button"
          onClick={toggleFullscreen}
          aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
          className="absolute bottom-3 right-3 z-30 p-2 rounded-lg bg-black/70 hover:bg-black/90 border border-white/15 text-white opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
        >
          {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
        </button>
      </div>
    );
  }

  // 6. Direct Private Video (Cloudflare R2 / Bunny CDN MP4 / S3 Signed URL — Custom Zero-Download Controls)
  if (parsed.kind === 'video') {
    return (
      <div
        ref={containerRef}
        tabIndex={0}
        onKeyDown={handleGuardKeyDown}
        onContextMenu={(e) => e.preventDefault()}
        onDragStart={(e) => e.preventDefault()}
        className="aspect-video w-full bg-[#0b0b0f] relative overflow-hidden select-none group focus:outline-none"
      >
        <video
          ref={htmlVideoRef}
          src={parsed.src}
          playsInline
          preload="metadata"
          controlsList="nodownload noremoteplayback"
          disablePictureInPicture
          onLoadedMetadata={(e) => {
            const dur = e.currentTarget.duration;
            if (Number.isFinite(dur) && dur > 0) setTotalTime(dur);
          }}
          onTimeUpdate={(e) => {
            setCurrentTime(e.currentTarget.currentTime || 0);
          }}
          onPlay={() => {
            setIsPlaying(true);
            setHasStarted(true);
          }}
          onPause={() => setIsPlaying(false)}
          onEnded={() => {
            setIsPlaying(false);
            setHasStarted(false);
          }}
          onContextMenu={(e) => e.preventDefault()}
          className="w-full h-full object-contain bg-black pointer-events-none"
        >
          আপনার ব্রাউজার ভিডিও প্লেব্যাক সমর্থন করে না।
        </video>

        <div
          onClick={togglePlayPause}
          onDoubleClick={toggleFullscreen}
          onContextMenu={(e) => e.preventDefault()}
          className="absolute inset-0 z-10 cursor-pointer"
        />

        {(!hasStarted || !isPlaying) && renderOpaqueCinemaCurtain()}
        {renderDynamicWatermark()}
        {renderCustomControlBar(true)}
      </div>
    );
  }

  // 7. No video linked yet placeholder
  return (
    <div
      onContextMenu={(e) => e.preventDefault()}
      className="aspect-video bg-[#141313] text-white p-6 md:p-10 flex flex-col justify-between relative select-none"
    >
      <div className="flex items-center justify-between text-xs text-neutral-400">
        <span>{courseTitle || 'LearnBiz HD Player'}</span>
        {duration ? (
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Clock className="w-3.5 h-3.5" /> {duration} মিনিট
          </span>
        ) : null}
      </div>

      <div className="my-auto text-center space-y-3.5">
        <div className="w-16 h-16 mx-auto rounded-full bg-[var(--red)]/90 grid place-items-center shadow-lg">
          <PlayCircle className="w-9 h-9 text-white" />
        </div>
        <h3 className="text-lg md:text-2xl font-bold text-balance max-w-xl mx-auto">{title}</h3>
        <p className="text-sm text-neutral-300 max-w-lg mx-auto leading-relaxed">
          {summary || 'এই লেসনের রেকর্ডেড ভিডিও প্লেয়ার প্রস্তুত। অ্যাডমিন YouTube Unlisted লিংক যুক্ত করলে এখানেই প্লে হবে।'}
        </p>
      </div>

      {typeof progressPct === 'number' ? (
        <div className="w-full bg-neutral-800 h-1.5 rounded-full overflow-hidden">
          <div className="h-full bg-[var(--red)] transition-all" style={{ width: `${progressRatioSafe(progressPct)}%` }} />
        </div>
      ) : (
        <div className="text-[11px] text-neutral-500 text-center">
          সম্পূর্ণ সুরক্ষিত HD ভিডিও ও রিসোর্স ড্যাশবোর্ডে উপলব্ধ
        </div>
      )}
    </div>
  );
};

function progressRatioSafe(pct: number): number {
  return Math.max(0, Math.min(100, Number(pct) || 0));
}
