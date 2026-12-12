import { doc, getDoc, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore';
import { db } from '../firebase';

export type VideoEmbedKind = 'youtube' | 'vimeo' | 'gdrive' | 'video' | 'iframe' | 'none';

export interface ParsedVideoSource {
  kind: VideoEmbedKind;
  src: string;
  videoId?: string;
}

export const FIRESTORE_FILE_PREFIX = 'firestore-file://';
export const MAX_DIGITAL_FILE_BYTES = 25 * 1024 * 1024; // 25 MB
const CHUNK_BINARY_SIZE = 350 * 1024; // 350 KB binary -> ~478 KB base64 (< 600 KB rule & 1 MB Firestore doc limit)
const CHUNKS_PER_BATCH = 8;

export interface FirestoreFileMeta {
  id: string;
  productId: string;
  fileName: string;
  mimeType: string;
  totalBytes: number;
  chunkCount: number;
  isFree: boolean;
}

export interface ResolvedFirestoreFile {
  objectUrl: string;
  fileName: string;
  mimeType: string;
  totalBytes: number;
}

const resolvedBlobCache = new Map<string, ResolvedFirestoreFile>();
const inflightResolutions = new Map<string, Promise<ResolvedFirestoreFile>>();

export function isFirestoreFileUrl(rawUrl?: string): boolean {
  return Boolean(rawUrl && rawUrl.trim().startsWith(FIRESTORE_FILE_PREFIX));
}

export function extractFirestoreFileId(rawUrl?: string): string | null {
  const clean = (rawUrl || '').trim();
  if (!clean.startsWith(FIRESTORE_FILE_PREFIX)) return null;
  const id = clean.slice(FIRESTORE_FILE_PREFIX.length).trim();
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(id)) return null;
  return id;
}

export function formatFileSizeLabel(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function inferMimeType(file: File): string {
  if (file.type && file.type.length <= 120) return file.type;
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.zip')) return 'application/zip';
  if (lower.endsWith('.txt')) return 'text/plain';
  if (lower.endsWith('.doc')) return 'application/msword';
  if (lower.endsWith('.docx')) return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  return 'application/octet-stream';
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const sliceSize = 0x8000;
  for (let i = 0; i < bytes.length; i += sliceSize) {
    const sub = bytes.subarray(i, i + sliceSize);
    binary += String.fromCharCode(...sub);
  }
  return btoa(binary);
}

function base64ToUint8(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

export async function uploadFirestoreDigitalFile(params: {
  file: File;
  productId: string;
  isFree: boolean;
  uploadedBy: string;
  onProgress?: (pct: number) => void;
}): Promise<{ fileId: string; fileUrl: string; fileName: string; sizeLabel: string }> {
  const { file, productId, isFree, uploadedBy, onProgress } = params;
  if (file.size <= 0) {
    throw new Error('ফাইলটি খালি। অনুগ্রহ করে সঠিক PDF বা ZIP ফাইল সিলেক্ট করুন।');
  }
  if (file.size > MAX_DIGITAL_FILE_BYTES) {
    throw new Error('ফাইলটি ২৫ MB-এর বেশি। ২৫ MB-এর নিচের ফাইল আপলোড করুন অথবা Google Drive লিংক দিন।');
  }

  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const chunkCount = Math.ceil(bytes.length / CHUNK_BINARY_SIZE);
  if (chunkCount > 100) {
    throw new Error('ফাইলটি অনুমোদিত সীমার চেয়ে বড়।');
  }

  const safeProductId = /^[a-zA-Z0-9_-]{1,128}$/.test(productId) ? productId : `prod_${Date.now().toString(36)}`;
  const fileId = `pf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const mimeType = inferMimeType(file);
  const cleanFileName = (file.name || 'digital-resource.pdf').slice(0, 240);

  onProgress?.(5);

  let uploadedChunks = 0;
  for (let start = 0; start < chunkCount; start += CHUNKS_PER_BATCH) {
    const batch = writeBatch(db);
    if (start === 0) {
      batch.set(doc(db, 'productFiles', fileId), {
        id: fileId,
        productId: safeProductId,
        fileName: cleanFileName,
        mimeType,
        totalBytes: bytes.length,
        chunkCount,
        isFree: Boolean(isFree),
        uploadedBy,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const end = Math.min(chunkCount, start + CHUNKS_PER_BATCH);
    for (let idx = start; idx < end; idx++) {
      const slice = bytes.subarray(idx * CHUNK_BINARY_SIZE, Math.min(bytes.length, (idx + 1) * CHUNK_BINARY_SIZE));
      const b64 = uint8ToBase64(slice);
      batch.set(doc(db, 'productFiles', fileId, 'chunks', String(idx)), {
        index: idx,
        data: b64,
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();
    uploadedChunks = end;
    onProgress?.(Math.min(100, Math.round((uploadedChunks / chunkCount) * 100)));
  }

  return {
    fileId,
    fileUrl: `${FIRESTORE_FILE_PREFIX}${fileId}`,
    fileName: cleanFileName,
    sizeLabel: formatFileSizeLabel(bytes.length),
  };
}

export async function syncFirestoreFileAccess(
  fileUrl: string | undefined,
  productId: string,
  isFree: boolean
): Promise<void> {
  const fileId = extractFirestoreFileId(fileUrl);
  if (!fileId) return;
  try {
    await updateDoc(doc(db, 'productFiles', fileId), {
      productId,
      isFree,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking if metadata already matches or offline
  }
}

export async function resolveFirestoreFileObjectUrl(rawUrl: string): Promise<ResolvedFirestoreFile> {
  const fileId = extractFirestoreFileId(rawUrl);
  if (!fileId) {
    throw new Error('অবৈধ ফাইল রেফারেন্স।');
  }

  const cached = resolvedBlobCache.get(fileId);
  if (cached) return cached;

  const existingPromise = inflightResolutions.get(fileId);
  if (existingPromise) return existingPromise;

  const task = (async () => {
    try {
      const metaSnap = await getDoc(doc(db, 'productFiles', fileId));
      if (!metaSnap.exists()) {
        throw new Error('ফাইলটি ডাটাবেসে পাওয়া যায়নি।');
      }
      const meta = metaSnap.data() as FirestoreFileMeta;
      const chunkCount = Math.max(1, Number(meta.chunkCount || 1));

      const arrays: Uint8Array[] = new Array(chunkCount);
      const READ_BATCH = 6;
      for (let start = 0; start < chunkCount; start += READ_BATCH) {
        const end = Math.min(chunkCount, start + READ_BATCH);
        const snaps = await Promise.all(
          Array.from({ length: end - start }, (_, offset) =>
            getDoc(doc(db, 'productFiles', fileId, 'chunks', String(start + offset)))
          )
        );
        for (let offset = 0; offset < snaps.length; offset++) {
          const snap = snaps[offset];
          if (!snap.exists()) {
            throw new Error('ফাইলের অংশ লোড করতে সমস্যা হয়েছে।');
          }
          const dataStr = String(snap.data().data || '');
          arrays[start + offset] = base64ToUint8(dataStr);
        }
      }

      const blob = new Blob(arrays as BlobPart[], { type: meta.mimeType || 'application/octet-stream' });
      const objectUrl = URL.createObjectURL(blob);
      const result: ResolvedFirestoreFile = {
        objectUrl,
        fileName: meta.fileName || 'digital-resource.pdf',
        mimeType: meta.mimeType || 'application/pdf',
        totalBytes: meta.totalBytes || blob.size,
      };
      resolvedBlobCache.set(fileId, result);
      return result;
    } finally {
      inflightResolutions.delete(fileId);
    }
  })();

  inflightResolutions.set(fileId, task);
  return task;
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

export function extractYouTubeVideoId(rawUrl?: string): string | null {
  const url = (rawUrl || '').trim();
  if (!url) return null;
  if (/^[a-zA-Z0-9_-]{11}$/.test(url)) return url;

  const patterns = [
    /(?:youtube\.com|youtube-nocookie\.com)\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/|v\/)([a-zA-Z0-9_-]{11})/,
    /youtu\.be\/([a-zA-Z0-9_-]{11})/,
  ];
  for (const re of patterns) {
    const match = url.match(re);
    if (match?.[1]) return match[1];
  }
  return null;
}

export function extractIframeSrc(rawInput?: string): string {
  const clean = (rawInput || '').trim();
  if (!clean) return '';
  const iframeSrcMatch = clean.match(/<iframe[^>]+src=["'](https:\/\/[^"']+)["']/i);
  if (iframeSrcMatch?.[1]) return iframeSrcMatch[1].trim();
  return clean;
}

export function isPrivateStreamHost(rawUrl?: string): boolean {
  const url = extractIframeSrc(rawUrl);
  if (!url) return false;
  return (
    /iframe\.mediadelivery\.net\/embed\//i.test(url) ||
    /cloudflarestream\.com\//i.test(url) ||
    /videodelivery\.net\//i.test(url) ||
    /player\.vimeo\.com\/video\//i.test(url) ||
    /vimeo\.com\/\d+/i.test(url) ||
    /\.b-cdn\.net\//i.test(url) ||
    /\.r2\.dev\//i.test(url) ||
    /\.(mp4|webm|ogg|m4v|mov)(\?.*)?$/i.test(url)
  );
}

export function normalizeStoredVideoSource(rawUrl?: string): string {
  const clean = extractIframeSrc(rawUrl);
  if (!clean) return '';
  const ytId = extractYouTubeVideoId(clean);
  // Store pure Unlisted YouTube ID in vault so direct watch URLs are not stored or exposed
  if (ytId) return ytId;
  return clean;
}

export function formatStudentWatermarkId(uid?: string | null): string {
  const clean = (uid || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  if (!clean) return 'LB-GUEST';
  return `LB-${clean.slice(0, 8)}`;
}

export function parseVideoSource(rawUrl?: string): ParsedVideoSource {
  const url = extractIframeSrc(rawUrl);
  if (!url) return { kind: 'none', src: '' };

  // YouTube (Full URL or Unlisted 11-char ID)
  const ytId = extractYouTubeVideoId(url);
  if (ytId) {
    return {
      kind: 'youtube',
      videoId: ytId,
      src: `https://www.youtube-nocookie.com/embed/${ytId}?controls=0&disablekb=1&fs=0&modestbranding=1&rel=0&iv_load_policy=3&playsinline=1`,
    };
  }

  // Vimeo (Domain-locked / Private Embed)
  const vimeoMatch = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeoMatch?.[1]) {
    return {
      kind: 'vimeo',
      videoId: vimeoMatch[1],
      src: `https://player.vimeo.com/video/${vimeoMatch[1]}?dnt=1&title=0&byline=0&portrait=0&badge=0`,
    };
  }

  // Google Drive video
  const driveId = extractGoogleDriveId(url);
  if (driveId) {
    return {
      kind: 'gdrive',
      videoId: driveId,
      src: `https://drive.google.com/file/d/${driveId}/preview`,
    };
  }

  // Direct HTML5 video (Cloudflare R2, Bunny CDN MP4, S3 Signed URL)
  if (/\.(mp4|webm|ogg|m4v|mov)(\?.*)?$/i.test(url) || url.startsWith('data:video/')) {
    return { kind: 'video', src: url };
  }

  // Bunny Stream / Cloudflare Stream / Generic HTTPS embed
  if (/^https:\/\//i.test(url) || /^http:\/\//i.test(url)) {
    return { kind: 'iframe', src: url };
  }

  return { kind: 'none', src: '' };
}

export function buildProtectedPdfPreviewUrl(rawUrl: string): {
  src: string;
  isGoogleDrive: boolean;
} {
  const clean = (rawUrl || '').trim();
  if (!clean) return { src: '', isGoogleDrive: false };
  const isGoogleDrive =
    /drive\.google\.com\//i.test(clean) || /docs\.google\.com\//i.test(clean);
  if (isGoogleDrive) {
    return { src: clean, isGoogleDrive: true };
  }
  const base = clean.split('#')[0];
  return { src: `${base}#toolbar=0&navpanes=0`, isGoogleDrive: false };
}

export function getDigitalFileUrls(rawUrl?: string): {
  previewUrl: string | null;
  downloadUrl: string | null;
  isDataUrl: boolean;
  isFirestoreFile: boolean;
} {
  const url = (rawUrl || '').trim();
  if (!url) return { previewUrl: null, downloadUrl: null, isDataUrl: false, isFirestoreFile: false };

  if (isFirestoreFileUrl(url)) {
    const fileId = extractFirestoreFileId(url);
    const cached = fileId ? resolvedBlobCache.get(fileId) : undefined;
    const canPreview = Boolean(
      cached &&
        (cached.mimeType === 'application/pdf' ||
          cached.mimeType.startsWith('text/') ||
          cached.fileName.toLowerCase().endsWith('.pdf'))
    );
    return {
      previewUrl: canPreview && cached ? cached.objectUrl : null,
      downloadUrl: cached ? cached.objectUrl : null,
      isDataUrl: false,
      isFirestoreFile: true,
    };
  }

  if (url.startsWith('data:')) {
    return {
      previewUrl: url.startsWith('data:application/pdf') ? url : null,
      downloadUrl: url,
      isDataUrl: true,
      isFirestoreFile: false,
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
      isFirestoreFile: false,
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
      isFirestoreFile: false,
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
      isFirestoreFile: false,
    };
  }

  // Google Drive Files
  const driveId = extractGoogleDriveId(url);
  if (driveId) {
    return {
      previewUrl: `https://drive.google.com/file/d/${driveId}/preview`,
      downloadUrl: `https://drive.google.com/uc?export=download&id=${driveId}`,
      isDataUrl: false,
      isFirestoreFile: false,
    };
  }

  if (/^https?:\/\//i.test(url)) {
    return {
      previewUrl: url,
      downloadUrl: url,
      isDataUrl: false,
      isFirestoreFile: false,
    };
  }

  return { previewUrl: null, downloadUrl: null, isDataUrl: false, isFirestoreFile: false };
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

export async function triggerDigitalDownload(options: {
  rawUrl?: string;
  fileName?: string;
  fallbackTitle: string;
  fallbackContent: string;
}): Promise<void> {
  if (isFirestoreFileUrl(options.rawUrl)) {
    const resolved = await resolveFirestoreFileObjectUrl(options.rawUrl!);
    const a = document.createElement('a');
    a.href = resolved.objectUrl;
    a.download = options.fileName || resolved.fileName || `${options.fallbackTitle}.pdf`;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => a.remove(), 250);
    return;
  }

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

export interface OptimizedImageResult {
  dataUrl: string;
  width: number;
  height: number;
  byteLength: number;
  keptOriginal: boolean;
}

export async function optimizeImageUpload(
  file: File,
  options?: { maxWidth?: number; maxDataUrlLength?: number }
): Promise<OptimizedImageResult> {
  const maxWidth = options?.maxWidth ?? 1600;
  const maxDataUrlLength = options?.maxDataUrlLength ?? 192000;

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('ছবিটি পড়া যায়নি। অনুগ্রহ করে অন্য ছবি চেষ্টা করুন।'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('সঠিক ইমেজ ফাইল (JPG, PNG বা WebP) নির্বাচন করুন।'));
    el.src = rawDataUrl;
  });

  const origW = img.naturalWidth || img.width || 1280;
  const origH = img.naturalHeight || img.height || 720;

  // Preserve crisp original image untouched when it already fits cleanly inside the storage limit
  if (
    rawDataUrl.length <= maxDataUrlLength &&
    origW <= 2400 &&
    /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(rawDataUrl)
  ) {
    return {
      dataUrl: rawDataUrl,
      width: origW,
      height: origH,
      byteLength: rawDataUrl.length,
      keptOriginal: true,
    };
  }

  const probe = document.createElement('canvas');
  probe.width = 2;
  probe.height = 2;
  const mime = probe.toDataURL('image/webp', 0.9).startsWith('data:image/webp')
    ? 'image/webp'
    : 'image/jpeg';

  const attempts: Array<{ widthCap: number; quality: number }> = [
    { widthCap: maxWidth, quality: 0.92 },
    { widthCap: maxWidth, quality: 0.86 },
    { widthCap: Math.min(maxWidth, 1440), quality: 0.88 },
    { widthCap: Math.min(maxWidth, 1280), quality: 0.88 },
    { widthCap: Math.min(maxWidth, 1280), quality: 0.82 },
    { widthCap: Math.min(maxWidth, 1080), quality: 0.8 },
    { widthCap: Math.min(maxWidth, 960), quality: 0.76 },
    { widthCap: Math.min(maxWidth, 800), quality: 0.72 },
  ];

  let lastResult: OptimizedImageResult | null = null;
  let lastKey = '';

  for (const attempt of attempts) {
    const targetW = Math.max(1, Math.min(attempt.widthCap, origW));
    const targetH = Math.max(1, Math.round((origH * targetW) / origW));
    const key = `${targetW}_${attempt.quality}`;
    if (key === lastKey) continue;
    lastKey = key;

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    if (mime === 'image/jpeg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, targetW, targetH);
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const out = canvas.toDataURL(mime, attempt.quality);
    lastResult = {
      dataUrl: out,
      width: targetW,
      height: targetH,
      byteLength: out.length,
      keptOriginal: false,
    };

    if (out.length <= maxDataUrlLength) {
      return lastResult;
    }
  }

  if (lastResult && lastResult.byteLength <= 198000) {
    return lastResult;
  }

  throw new Error('ছবিটির ফাইল সাইজ অনেক বড়। অনুগ্রহ করে ছোট সাইজের JPG বা WebP ছবি দিন অথবা ইমেজ লিংক ব্যবহার করুন।');
}
