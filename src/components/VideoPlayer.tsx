import React from 'react';
import { Clock, PlayCircle } from 'lucide-react';
import { parseVideoSource } from '../utils/media';

interface VideoPlayerProps {
  videoUrl?: string;
  title: string;
  summary?: string;
  duration?: number;
  courseTitle?: string;
  progressPct?: number;
}

export const VideoPlayer: React.FC<VideoPlayerProps> = ({
  videoUrl,
  title,
  summary,
  duration,
  courseTitle,
  progressPct,
}) => {
  const parsed = parseVideoSource(videoUrl);

  if (parsed.kind === 'youtube' || parsed.kind === 'vimeo' || parsed.kind === 'gdrive' || parsed.kind === 'iframe') {
    return (
      <div className="aspect-video w-full bg-black relative overflow-hidden">
        <iframe
          src={parsed.src}
          title={title}
          className="w-full h-full border-0"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </div>
    );
  }

  if (parsed.kind === 'video') {
    return (
      <div className="aspect-video w-full bg-black relative overflow-hidden">
        <video
          src={parsed.src}
          controls
          playsInline
          controlsList="nodownload"
          className="w-full h-full object-contain bg-black"
        >
          আপনার ব্রাউজার ভিডিও প্লেব্যাক সমর্থন করে না।
        </video>
      </div>
    );
  }

  return (
    <div className="aspect-video bg-[#141313] text-white p-6 md:p-10 flex flex-col justify-between relative">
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
          {summary || 'এই লেসনের রেকর্ডেড ভিডিও প্লেয়ার প্রস্তুত। অ্যাডমিন ভিডিও লিংক যুক্ত করলে এখানেই প্লে হবে।'}
        </p>
      </div>

      {typeof progressPct === 'number' ? (
        <div className="w-full bg-neutral-800 h-1.5 rounded-full overflow-hidden">
          <div className="h-full bg-[var(--red)] transition-all" style={{ width: `${progressPct}%` }} />
        </div>
      ) : (
        <div className="text-[11px] text-neutral-500 text-center">
          সম্পূর্ণ HD ভিডিও এবং রিসোর্স ড্যাশবোর্ডে উপলব্ধ
        </div>
      )}
    </div>
  );
};
