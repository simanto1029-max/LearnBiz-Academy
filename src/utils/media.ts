export type VideoEmbedKind = 'youtube' | 'vimeo' | 'gdrive' | 'video' | 'iframe' | 'none';

export interface ParsedVideoSource {
  kind: VideoEmbedKind;
  src: string;
}

export function extractGoogleDriveId(url: string): string | null {
  const clean = url.trim();
  const patterns = [
    /drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/,
    /drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/,
    /drive\.google\.com\/uc\?(?:.*&)?id=([a-zA-Z0-9_-]+)/,
  ];
  for (const re of patterns) {
    const m = clean.match(re);
    if (m?.[1]) return m[1];
  }
  return null;
}

export function parseVideoSource(rawUrl?: string): ParsedVideoSource {
  const url = (rawUrl || '').trim();
  if (!url) return { kind: 'none', src: '' };

  // YouTube
  const ytMatch = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{6,})/
  );
  if (ytMatch?.[1]) {
    return {
      kind: 'youtube',
      src: `https://www.youtube-nocookie.com/embed/${ytMatch[1]}?rel=0&modestbranding=1`,
    };
  }

  // Vimeo
  const vimeoMatch = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeoMatch?.[1]) {
    return {
      kind: 'vimeo',
      src: `https://player.vimeo.com/video/${vimeoMatch[1]}`,
    };
  }

  // Google Drive video
  const driveId = extractGoogleDriveId(url);
  if (driveId) {
    return {
      kind: 'gdrive',
      src: `https://drive.google.com/file/d/${driveId}/preview`,
    };
  }

  // Direct HTML5 video
  if (/\.(mp4|webm|ogg|m4v)(\?.*)?$/i.test(url) || url.startsWith('data:video/')) {
    return { kind: 'video', src: url };
  }

  // Generic embeddable HTTPS URL
  if (/^https?:\/\//i.test(url)) {
    return { kind: 'iframe', src: url };
  }

  return { kind: 'none', src: '' };
}

export function getDigitalFileUrls(rawUrl?: string): {
  previewUrl: string | null;
  downloadUrl: string | null;
  isDataUrl: boolean;
} {
  const url = (rawUrl || '').trim();
  if (!url) return { previewUrl: null, downloadUrl: null, isDataUrl: false };

  if (url.startsWith('data:')) {
    return {
      previewUrl: url.startsWith('data:application/pdf') ? url : null,
      downloadUrl: url,
      isDataUrl: true,
    };
  }

  const driveId = extractGoogleDriveId(url);
  if (driveId) {
    return {
      previewUrl: `https://drive.google.com/file/d/${driveId}/preview`,
      downloadUrl: `https://drive.google.com/uc?export=download&id=${driveId}`,
      isDataUrl: false,
    };
  }

  if (/^https?:\/\//i.test(url)) {
    return {
      previewUrl: url,
      downloadUrl: url,
      isDataUrl: false,
    };
  }

  return { previewUrl: null, downloadUrl: null, isDataUrl: false };
}
