'use client';

import {
  generateUuidFileName,
  MAX_DOCUMENT_BYTES,
  MAX_IMAGE_BYTES,
  validateUploadMetadata,
  verifyFileMagicBytes,
  type AllowedUploadBucket,
  type UploadKind,
} from '@/lib/upload-security';

export interface SecureUploadResult {
  publicUrl: string;
  storagePath: string;
  contentType: string;
  size: number;
}

const DEFAULT_MAX_IMAGE_DIMENSION = 2048;

async function readHeadBytes(file: File, length = 64): Promise<Uint8Array> {
  const buffer = await file.slice(0, length).arrayBuffer();
  return new Uint8Array(buffer);
}

/**
 * İstemci tarafında dosya doğrulaması (MIME, uzantı, boyut ve magic bytes).
 */
export async function validateClientFile(
  file: File,
  kind: UploadKind,
  customMaxBytes?: number
): Promise<{ ok: true; extension: string; normalizedMime: string } | { ok: false; error: string }> {
  const meta = validateUploadMetadata(file.name, file.type, file.size, kind, customMaxBytes);
  if (!meta.ok || !meta.extension || !meta.normalizedMime) {
    return { ok: false, error: meta.error || 'Geçersiz dosya.' };
  }

  const head = await readHeadBytes(file);
  const magic = verifyFileMagicBytes(head, meta.extension);
  if (!magic.ok) {
    return { ok: false, error: magic.error || 'Dosya içeriği doğrulanamadı.' };
  }

  return { ok: true, extension: meta.extension, normalizedMime: meta.normalizedMime };
}

/**
 * Görseli HTML5 Canvas üzerinden yeniden encode ederek tüm EXIF/GPS/cihaz metadatasını temizler.
 * Çıktı olarak WebP (desteklenmiyorsa JPEG) ve UUID dosya adıyla yeni bir File döndürür.
 */
export async function stripImageExifWithCanvas(
  file: File,
  options?: { maxDimension?: number; quality?: number; maxBytes?: number }
): Promise<File> {
  const maxDimension = options?.maxDimension ?? DEFAULT_MAX_IMAGE_DIMENSION;
  const quality = options?.quality ?? 0.88;
  const maxBytes = options?.maxBytes ?? MAX_IMAGE_BYTES;

  const check = await validateClientFile(file, 'image', maxBytes);
  if (!check.ok) {
    throw new Error(check.error);
  }

  let width = 0;
  let height = 0;
  let drawSource: CanvasImageSource;
  let cleanup: () => void = () => {};

  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(file);
    width = bitmap.width;
    height = bitmap.height;
    drawSource = bitmap;
    cleanup = () => bitmap.close();
  } else {
    const objectUrl = URL.createObjectURL(file);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Görsel işlenemedi.'));
      el.src = objectUrl;
    });
    width = img.naturalWidth || img.width;
    height = img.naturalHeight || img.height;
    drawSource = img;
    cleanup = () => URL.revokeObjectURL(objectUrl);
  }

  try {
    if (!width || !height) {
      throw new Error('Geçersiz görsel boyutları.');
    }

    const scale = Math.min(1, maxDimension / Math.max(width, height));
    const targetWidth = Math.max(1, Math.round(width * scale));
    const targetHeight = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Tarayıcı görsel işleme bağlamı oluşturulamadı.');
    }

    ctx.drawImage(drawSource, 0, 0, targetWidth, targetHeight);

    const toBlob = (type: string, q: number) =>
      new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, q));

    // Önce WebP dene; desteklenmiyorsa JPEG fallback
    let blob = await toBlob('image/webp', quality);
    let outputMime: 'image/webp' | 'image/jpeg' = 'image/webp';
    let outputExt: 'webp' | 'jpg' = 'webp';

    if (!blob || blob.type !== 'image/webp') {
      blob = await toBlob('image/jpeg', 0.9);
      outputMime = 'image/jpeg';
      outputExt = 'jpg';
    }

    if (!blob) {
      throw new Error('Görsel yeniden kodlanamadı.');
    }

    if (blob.size > maxBytes) {
      // Biraz daha sıkıştırarak limite indir
      blob = await toBlob(outputMime, 0.72);
      if (!blob || blob.size > maxBytes) {
        throw new Error(
          `Görsel boyutu en fazla ${Math.round(maxBytes / (1024 * 1024))} MB olabilir.`
        );
      }
    }

    const uuidName = generateUuidFileName(outputExt);
    return new File([blob], uuidName, { type: outputMime });
  } finally {
    cleanup();
  }
}

/**
 * İstemci doğrulaması + (görsellerde) Canvas EXIF temizleme + sunucu `/api/uploads` doğrulamalı yükleme.
 */
export async function uploadSecureFile(params: {
  file: File;
  bucket: AllowedUploadBucket;
  kind: UploadKind;
  folder?: string;
  maxBytes?: number;
}): Promise<SecureUploadResult> {
  const { file, bucket, kind, folder, maxBytes } = params;
  const resolvedMaxBytes =
    maxBytes ?? (kind === 'image' ? MAX_IMAGE_BYTES : MAX_DOCUMENT_BYTES);

  let uploadFile: File;

  if (kind === 'image') {
    uploadFile = await stripImageExifWithCanvas(file, { maxBytes: resolvedMaxBytes });
  } else {
    const check = await validateClientFile(file, 'document', resolvedMaxBytes);
    if (!check.ok) {
      throw new Error(check.error);
    }
    const uuidName = generateUuidFileName(check.extension);
    uploadFile = new File([file], uuidName, { type: check.normalizedMime });
  }

  const formData = new FormData();
  formData.append('file', uploadFile);
  formData.append('bucket', bucket);
  formData.append('kind', kind);
  if (folder) {
    formData.append('folder', folder);
  }

  const response = await fetch('/api/uploads', {
    method: 'POST',
    body: formData,
  });

  const body = (await response.json().catch(() => null)) as
    | (SecureUploadResult & { error?: string })
    | null;

  if (!response.ok || !body?.publicUrl) {
    throw new Error(body?.error || 'Dosya yüklenemedi.');
  }

  return {
    publicUrl: body.publicUrl,
    storagePath: body.storagePath,
    contentType: body.contentType,
    size: body.size,
  };
}
