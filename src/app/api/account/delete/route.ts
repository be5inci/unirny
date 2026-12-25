import { NextResponse } from 'next/server';
import { createClient as createSupabaseAdmin } from '@supabase/supabase-js';
import { createClient } from '@/utils/supabase/server';

const USER_STORAGE_BUCKETS = [
  'avatars',
  'forum-uploads',
  'feed_media',
  'market_images',
  'homework_files',
] as const;

async function cleanupUserStorageFolder(
  adminClient: any,
  bucket: string,
  prefix: string
): Promise<void> {
  try {
    const { data: items, error } = await adminClient.storage.from(bucket).list(prefix, {
      limit: 100,
    });
    if (error || !items || items.length === 0) return;

    const filesToDelete: string[] = [];
    for (const item of items) {
      const fullPath = `${prefix}/${item.name}`;
      if (item.id === null) {
        // Alt klasör (ör. forum-uploads/{uid}/images veya replies/images)
        await cleanupUserStorageFolder(adminClient, bucket, fullPath);
      } else {
        filesToDelete.push(fullPath);
      }
    }

    if (filesToDelete.length > 0) {
      await adminClient.storage.from(bucket).remove(filesToDelete);
    }
  } catch {
    // Depolama temizliği sırasında eksik bucket/klasör akışı durdurmasın
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as { confirmation?: string } | null;
    const confirmation = (body?.confirmation || '').trim().toLocaleUpperCase('tr-TR');

    if (confirmation !== 'SİL') {
      return NextResponse.json(
        { error: 'Hesabınızı silmek için onay kutusuna "SİL" yazmalısınız.' },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: 'Bu işlem için aktif bir oturum gereklidir.' },
        { status: 401 }
      );
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json(
        {
          error:
            'Sunucu yapılandırması eksik: SUPABASE_SERVICE_ROLE_KEY tanımlanmadığı için hesap silme işlemi tamamlanamadı.',
        },
        { status: 500 }
      );
    }

    const adminClient = createSupabaseAdmin(supabaseUrl, serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    const userId = user.id;

    // 1. Kullanıcının depolama klasörlerindeki dosyaları en iyi çabayla temizle
    await Promise.all(
      USER_STORAGE_BUCKETS.map((bucket) => cleanupUserStorageFolder(adminClient, bucket, userId))
    );

    // 2. İlişkili kişisel verileri (FK engeli ihtimaline karşı) en iyi çabayla temizle
    const cleanupSteps: Array<{ table: string; column: string }> = [
      { table: 'notifications', column: 'user_id' },
      { table: 'direct_messages', column: 'sender_id' },
      { table: 'direct_messages', column: 'receiver_id' },
      { table: 'follows', column: 'follower_id' },
      { table: 'follows', column: 'following_id' },
      { table: 'reports', column: 'reporter_id' },
      { table: 'poll_entries', column: 'user_id' },
      { table: 'forum_likes', column: 'user_id' },
      { table: 'forum_bookmarks', column: 'user_id' },
      { table: 'forum_replies', column: 'author_id' },
      { table: 'forum_threads', column: 'author_id' },
      { table: 'post_likes', column: 'user_id' },
      { table: 'post_bookmarks', column: 'user_id' },
      { table: 'post_comments', column: 'author_id' },
      { table: 'poll_votes', column: 'user_id' },
      { table: 'posts', column: 'author_id' },
      { table: 'market_items', column: 'user_id' },
      { table: 'meetup_attendees', column: 'user_id' },
      { table: 'meetups', column: 'creator_id' },
      { table: 'group_members', column: 'user_id' },
      { table: 'groups', column: 'owner_id' },
      { table: 'project_applications', column: 'user_id' },
      { table: 'projects', column: 'owner_id' },
      { table: 'homework_favorites', column: 'user_id' },
      { table: 'homework_comments', column: 'user_id' },
      { table: 'homeworks', column: 'uploader_id' },
      { table: 'events', column: 'creator_id' },
      { table: 'messages', column: 'sender_id' },
      { table: 'mentorships', column: 'mentor_id' },
      { table: 'mentorships', column: 'mentee_id' },
      { table: 'profiles', column: 'id' },
    ];

    for (const step of cleanupSteps) {
      try {
        await adminClient.from(step.table).delete().eq(step.column, userId);
      } catch {
        // Mevcut olmayan tablo veya satırlar yoksayılır
      }
    }

    // 3. Supabase Auth kullanıcısını kalıcı olarak sil
    const { error: deleteUserError } = await adminClient.auth.admin.deleteUser(userId);
    if (deleteUserError) {
      console.error('auth.admin.deleteUser error:', deleteUserError);
      return NextResponse.json(
        { error: `Hesap silinemedi: ${deleteUserError.message}` },
        { status: 500 }
      );
    }

    // 4. Sunucu çerez oturumunu kapat
    await supabase.auth.signOut();

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('Account delete API error:', err);
    return NextResponse.json(
      { error: err?.message || 'Hesap silinirken beklenmeyen bir hata oluştu.' },
      { status: 500 }
    );
  }
}
