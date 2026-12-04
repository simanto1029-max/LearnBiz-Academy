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

  // Google Sheets
  const sheetsMatch = url.match(/docs\.google\.com\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
  if (sheetsMatch?.[1]) {
    const id = sheetsMatch[1];
    return {
      previewUrl: `https://docs.google.com/spreadsheets/d/${id}/preview`,
      downloadUrl: `https://docs.google.com/spreadsheets/d/${id}/export?format=xlsx`,
      isDataUrl: false,
    };
  }

  // Google Docs
  const docsMatch = url.match(/docs\.google\.com\/document\/d\/([a-zA-Z0-9_-]+)/);
  if (docsMatch?.[1]) {
    const id = docsMatch[1];
    return {
      previewUrl: `https://docs.google.com/document/d/${id}/preview`,
      downloadUrl: `https://docs.google.com/document/d/${id}/export?format=pdf`,
      isDataUrl: false,
    };
  }

  // Google Slides
  const slidesMatch = url.match(/docs\.google\.com\/presentation\/d\/([a-zA-Z0-9_-]+)/);
  if (slidesMatch?.[1]) {
    const id = slidesMatch[1];
    return {
      previewUrl: `https://docs.google.com/presentation/d/${id}/preview`,
      downloadUrl: `https://docs.google.com/presentation/d/${id}/export/pdf`,
      isDataUrl: false,
    };
  }

  // Google Drive Files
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

function dataUrlToBlob(dataUrl: string): Blob | null {
  try {
    const parts = dataUrl.split(',');
    if (parts.length < 2) return null;
    const mimeMatch = parts[0].match(/:(.*?);/);
    const mime = mimeMatch?.[1] || 'application/octet-stream';
    const bstr = atob(parts[1]);
    const n = bstr.length;
    const u8arr = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      u8arr[i] = bstr.charCodeAt(i);
    }
    return new Blob([u8arr], { type: mime });
  } catch {
    return null;
  }
}

export function triggerDigitalDownload(options: {
  rawUrl?: string;
  fileName?: string;
  fallbackTitle: string;
  fallbackContent: string;
}): void {
  const fileInfo = getDigitalFileUrls(options.rawUrl);

  if (fileInfo.downloadUrl) {
    if (fileInfo.isDataUrl) {
      const blob = dataUrlToBlob(fileInfo.downloadUrl);
      const href = blob ? URL.createObjectURL(blob) : fileInfo.downloadUrl;
      const a = document.createElement('a');
      a.href = href;
      a.download = options.fileName || `${options.fallbackTitle}.pdf`;
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        a.remove();
        if (blob) URL.revokeObjectURL(href);
      }, 250);
      return;
    }

    const a = document.createElement('a');
    a.href = fileInfo.downloadUrl;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    if (options.fileName) {
      a.download = options.fileName;
    }
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => a.remove(), 250);
    return;
  }

  const blob = new Blob([options.fallbackContent], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${options.fallbackTitle.replace(/\s+/g, '-')}-Guide.txt`;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 250);
}
