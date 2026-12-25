import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import { isAdminPlatformRole } from '@/lib/reports';
import {
  generateUuidFileName,
  validateUploadMetadata,
  verifyFileMagicBytes,
  type AllowedUploadBucket,
  type UploadKind,
} from '@/lib/upload-security';

const ALLOWED_BUCKETS = new Set<AllowedUploadBucket>([
  'forum-uploads',
  'avatars',
  'feed_media',
  'market_images',
  'homework_files',
]);

const ALLOWED_FOLDERS: Record<AllowedUploadBucket, Set<string>> = {
  'forum-uploads': new Set(['images', 'files', 'replies/images', 'replies/files']),
  avatars: new Set(['', 'team']),
  feed_media: new Set(['']),
  market_images: new Set(['']),
  homework_files: new Set(['']),
};

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: 'Dosya yüklemek için giriş yapmalısınız.' },
        { status: 401 }
      );
    }

    const formData = await request.formData();
    const rawFile = formData.get('file');
    const bucket = String(formData.get('bucket') || '').trim() as AllowedUploadBucket;
    const kind = String(formData.get('kind') || '').trim() as UploadKind;
    const rawFolder = String(formData.get('folder') || '').trim();

    if (!(rawFile instanceof File)) {
      return NextResponse.json({ error: 'Yüklenecek dosya bulunamadı.' }, { status: 400 });
    }

    if (!ALLOWED_BUCKETS.has(bucket)) {
      return NextResponse.json({ error: 'Geçersiz depolama alanı.' }, { status: 400 });
    }

    if (kind !== 'image' && kind !== 'document') {
      return NextResponse.json({ error: 'Geçersiz dosya kategorisi.' }, { status: 400 });
    }

    // Sadece görsel kabul eden bucket'larda belge yüklenmesini engelle
    if (
      (bucket === 'avatars' || bucket === 'feed_media' || bucket === 'market_images') &&
      kind !== 'image'
    ) {
      return NextResponse.json(
        { error: 'Bu alana yalnızca JPEG, PNG veya WebP görselleri yüklenebilir.' },
        { status: 400 }
      );
    }

    const allowedFolderSet = ALLOWED_FOLDERS[bucket];
    if (!allowedFolderSet.has(rawFolder)) {
      return NextResponse.json({ error: 'Geçersiz klasör hedefi.' }, { status: 400 });
    }

    // Team avatar yüklemesi sadece adminlere açık
    if (bucket === 'avatars' && rawFolder === 'team') {
      const { data: profile } = await supabase
        .from('profiles')
        .select('platform_role')
        .eq('id', user.id)
        .maybeSingle();

      if (!isAdminPlatformRole(profile?.platform_role)) {
        return NextResponse.json(
          { error: 'Ekip görseli yükleme yetkiniz bulunmuyor.' },
          { status: 403 }
        );
      }
    }

    // 1. Sunucu tarafı MIME, uzantı ve boyut kontrolü
    const metaCheck = validateUploadMetadata(rawFile.name, rawFile.type, rawFile.size, kind);
    if (!metaCheck.ok || !metaCheck.extension || !metaCheck.normalizedMime) {
      return NextResponse.json(
        { error: metaCheck.error || 'Dosya doğrulamasından geçemedi.' },
        { status: 400 }
      );
    }

    // 2. Sunucu tarafı Magic Bytes imza doğrulaması
    const arrayBuffer = await rawFile.arrayBuffer();
    const bytes = new Uint8Array(arrayBuffer);
    const magicCheck = verifyFileMagicBytes(bytes, metaCheck.extension);
    if (!magicCheck.ok) {
      return NextResponse.json(
        { error: magicCheck.error || 'Dosya içeriği güvenlik taramasından geçemedi.' },
        { status: 400 }
      );
    }

    // 3. Kullanıcı dosya adını hiç kullanmadan rastgele UUID path üret
    const uuidFileName = generateUuidFileName(metaCheck.extension);
    const storagePath =
      bucket === 'avatars' && rawFolder === 'team'
        ? `team/${uuidFileName}`
        : rawFolder
          ? `${user.id}/${rawFolder}/${uuidFileName}`
          : `${user.id}/${uuidFileName}`;

    const { error: uploadError } = await supabase.storage
      .from(bucket)
      .upload(storagePath, bytes, {
        contentType: metaCheck.normalizedMime,
        cacheControl: '3600',
        upsert: false,
      });

    if (uploadError) {
      return NextResponse.json(
        { error: `Dosya yüklenemedi: ${uploadError.message}` },
        { status: 500 }
      );
    }

    const { data: publicUrlData } = supabase.storage.from(bucket).getPublicUrl(storagePath);

    return NextResponse.json({
      publicUrl: publicUrlData.publicUrl,
      storagePath,
      contentType: metaCheck.normalizedMime,
      size: bytes.byteLength,
    });
  } catch (err: any) {
    console.error('Upload API error:', err);
    return NextResponse.json(
      { error: err?.message || 'Dosya yüklenirken beklenmeyen bir hata oluştu.' },
      { status: 500 }
    );
  }
}
