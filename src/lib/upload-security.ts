export type UploadKind = 'image' | 'document';

export type AllowedUploadBucket =
  | 'forum-uploads'
  | 'avatars'
  | 'feed_media'
  | 'market_images'
  | 'homework_files';

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024; // 10 MB

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const ALLOWED_DOCUMENT_MIME_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
] as const;

export const ALLOWED_IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp'] as const;
export const ALLOWED_DOCUMENT_EXTENSIONS = ['pdf', 'docx'] as const;

const BLOCKED_EXTENSIONS = new Set([
  'svg',
  'svgz',
  'html',
  'htm',
  'xhtml',
  'xml',
  'js',
  'mjs',
  'cjs',
  'ts',
  'tsx',
  'jsx',
  'exe',
  'dll',
  'bat',
  'cmd',
  'sh',
  'bash',
  'ps1',
  'msi',
  'com',
  'scr',
  'vbs',
  'pif',
  'jar',
  'php',
  'py',
  'rb',
  'pl',
  'apk',
  'dmg',
  'app',
]);

const BLOCKED_MIME_PREFIXES = [
  'image/svg',
  'text/html',
  'application/javascript',
  'text/javascript',
  'application/x-msdownload',
  'application/x-dosexec',
  'application/x-executable',
  'application/x-sh',
  'application/x-httpd-php',
];

export const IMAGE_INPUT_ACCEPT = 'image/jpeg,image/png,image/webp';
export const DOCUMENT_INPUT_ACCEPT =
  '.pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document';

export interface UploadValidationResult {
  ok: boolean;
  error?: string;
  normalizedMime?: string;
  extension?: string;
}

export function getFileExtension(fileName: string): string {
  const cleaned = (fileName || '').trim().toLowerCase();
  const lastDot = cleaned.lastIndexOf('.');
  if (lastDot === -1 || lastDot === cleaned.length - 1) return '';
  return cleaned.slice(lastDot + 1).replace(/[^a-z0-9]/g, '');
}

export function validateUploadMetadata(
  fileName: string,
  mimeType: string,
  sizeBytes: number,
  kind: UploadKind,
  customMaxBytes?: number
): UploadValidationResult {
  const ext = getFileExtension(fileName);
  const mime = (mimeType || '').trim().toLowerCase();

  if (BLOCKED_EXTENSIONS.has(ext) || BLOCKED_MIME_PREFIXES.some((prefix) => mime.startsWith(prefix))) {
    return {
      ok: false,
      error: 'SVG veya çalıştırılabilir dosya türleri güvenlik nedeniyle engellenmiştir.',
    };
  }

  if (sizeBytes <= 0) {
    return { ok: false, error: 'Boş dosya yüklenemez.' };
  }

  const maxBytes =
    customMaxBytes ?? (kind === 'image' ? MAX_IMAGE_BYTES : MAX_DOCUMENT_BYTES);
  const maxMb = Math.round((maxBytes / (1024 * 1024)) * 10) / 10;

  if (sizeBytes > maxBytes) {
    return {
      ok: false,
      error:
        kind === 'image'
          ? `Görsel boyutu en fazla ${maxMb} MB olabilir.`
          : `Belge boyutu en fazla ${maxMb} MB olabilir.`,
    };
  }

  if (kind === 'image') {
    const validMime = (ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(mime);
    const validExt = (ALLOWED_IMAGE_EXTENSIONS as readonly string[]).includes(ext);
    if (!validMime || !validExt) {
      return {
        ok: false,
        error: 'Yalnızca JPEG, PNG veya WebP formatındaki görseller yüklenebilir.',
      };
    }

    const canonicalExt = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
    return { ok: true, normalizedMime: mime, extension: canonicalExt };
  }

  // Document (PDF / DOCX)
  const isPdf = mime === 'application/pdf' && ext === 'pdf';
  const isDocx =
    (mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      mime === 'application/octet-stream' ||
      mime === '') &&
    ext === 'docx';

  if (!isPdf && !isDocx) {
    return {
      ok: false,
      error: 'Yalnızca PDF (.pdf) veya Word (.docx) belgeleri yüklenebilir.',
    };
  }

  return {
    ok: true,
    normalizedMime: isPdf
      ? 'application/pdf'
      : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    extension: isPdf ? 'pdf' : 'docx',
  };
}

/**
 * Dosya içeriğinin ilk baytlarını (magic bytes) kontrol ederek MIME/uzantı sahteciliğini engeller.
 */
export function verifyFileMagicBytes(
  bytes: Uint8Array,
  expectedExtension: string
): UploadValidationResult {
  if (!bytes || bytes.length < 4) {
    return { ok: false, error: 'Dosya içeriği okunamadı veya geçersiz.' };
  }

  // SVG / HTML / script / çalıştırılabilir imza kontrolü
  const headAscii = new TextDecoder('ascii', { fatal: false })
    .decode(bytes.subarray(0, Math.min(bytes.length, 64)))
    .trimStart()
    .toLowerCase();

  if (
    headAscii.startsWith('<svg') ||
    headAscii.startsWith('<?xml') ||
    headAscii.startsWith('<!doctype') ||
    headAscii.startsWith('<html') ||
    headAscii.startsWith('<script') ||
    headAscii.startsWith('#!') ||
    (bytes[0] === 0x4d && bytes[1] === 0x5a) // MZ (Windows PE/EXE/DLL)
  ) {
    return {
      ok: false,
      error: 'Güvenlik taraması başarısız: SVG, HTML veya çalıştırılabilir içerik engellendi.',
    };
  }

  const ext = expectedExtension.toLowerCase();

  if (ext === 'jpg' || ext === 'jpeg') {
    const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    return isJpeg
      ? { ok: true }
      : { ok: false, error: 'Dosya geçerli bir JPEG görseli değil.' };
  }

  if (ext === 'png') {
    const isPng =
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a;
    return isPng
      ? { ok: true }
      : { ok: false, error: 'Dosya geçerli bir PNG görseli değil.' };
  }

  if (ext === 'webp') {
    const isWebp =
      bytes.length >= 12 &&
      bytes[0] === 0x52 && // R
      bytes[1] === 0x49 && // I
      bytes[2] === 0x46 && // F
      bytes[3] === 0x46 && // F
      bytes[8] === 0x57 && // W
      bytes[9] === 0x45 && // E
      bytes[10] === 0x42 && // B
      bytes[11] === 0x50; // P
    return isWebp
      ? { ok: true }
      : { ok: false, error: 'Dosya geçerli bir WebP görseli değil.' };
  }

  if (ext === 'pdf') {
    const isPdf =
      bytes.length >= 5 &&
      bytes[0] === 0x25 && // %
      bytes[1] === 0x50 && // P
      bytes[2] === 0x44 && // D
      bytes[3] === 0x46 && // F
      bytes[4] === 0x2d; // -
    return isPdf
      ? { ok: true }
      : { ok: false, error: 'Dosya geçerli bir PDF belgesi değil.' };
  }

  if (ext === 'docx') {
    const isZip =
      bytes[0] === 0x50 &&
      bytes[1] === 0x4b &&
      ((bytes[2] === 0x03 && bytes[3] === 0x04) ||
        (bytes[2] === 0x05 && bytes[3] === 0x06) ||
        (bytes[2] === 0x07 && bytes[3] === 0x08));
    return isZip
      ? { ok: true }
      : { ok: false, error: 'Dosya geçerli bir DOCX belgesi değil.' };
  }

  return { ok: false, error: 'Desteklenmeyen dosya türü.' };
}

export function generateUuidFileName(extension: string): string {
  const safeExt = extension.toLowerCase().replace(/[^a-z0-9]/g, '') || 'bin';
  const uuid =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  return `${uuid}.${safeExt}`;
}
