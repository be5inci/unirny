'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Bookmark,
  CornerDownRight,
  Flag,
  Heart,
  Link2,
  Lock,
  MessageSquare,
  MoreHorizontal,
  Pin,
  PinOff,
  Share2,
  Trash2,
  Unlock,
  UserRound,
  ZoomIn,
} from 'lucide-react';
import { toast } from 'sonner';
import { createClient } from '@/utils/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { GroupedCard, GroupedRow } from '@/components/ui/grouped-list';
import { FileAttachmentCard } from '@/components/forum/FileAttachmentCard';
import { ImageLightbox } from '@/components/forum/ImageLightbox';
import { ReportModal, type ReportModalTarget } from '@/components/common/ReportModal';
import { VerifiedBadge } from '@/components/common/VerifiedBadge';
import { isStaffPlatformRole } from '@/lib/reports';
import {
  ReplyComposer,
  type ReplyComposerSubmitPayload,
} from '@/components/forum/ReplyComposer';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useIsMobile } from '@/hooks/use-is-mobile';
import { fireSubtleConfetti, triggerHaptic } from '@/lib/confetti';
import { getInitials } from '@/lib/avatar';
import {
  buildReplyTree,
  formatFullDateTime,
  formatRelativeTime,
  getFileNameFromUrl,
  sanitizeStorageFileName,
  type Forum,
  type ForumAuthorProfile,
  type ForumReply,
  type ForumThread,
} from '@/lib/forum';

function ThreadDetailSkeleton() {
  return (
    <div className="container mx-auto max-w-4xl px-4 py-6 sm:py-8 space-y-5">
      <div className="h-5 w-28 animate-pulse rounded-md bg-muted" />
      <div className="rounded-2xl border border-black/5 dark:border-white/8 bg-card p-6 space-y-5">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 animate-pulse rounded-full bg-muted" />
          <div className="space-y-1.5">
            <div className="h-4 w-32 animate-pulse rounded bg-muted" />
            <div className="h-3 w-24 animate-pulse rounded bg-muted/70" />
          </div>
        </div>
        <div className="h-7 w-3/4 animate-pulse rounded-lg bg-muted" />
        <div className="space-y-2">
          <div className="h-4 w-full animate-pulse rounded bg-muted/70" />
          <div className="h-4 w-5/6 animate-pulse rounded bg-muted/70" />
          <div className="h-4 w-2/3 animate-pulse rounded bg-muted/60" />
        </div>
        <div className="flex gap-2 border-t border-black/5 dark:border-white/5 pt-4">
          <div className="h-10 w-24 animate-pulse rounded-xl bg-muted/70" />
          <div className="h-10 w-24 animate-pulse rounded-xl bg-muted/70" />
        </div>
      </div>
      <div className="rounded-2xl border border-black/5 dark:border-white/8 bg-card p-6 space-y-4">
        <div className="h-5 w-28 animate-pulse rounded bg-muted" />
        <div className="h-28 w-full animate-pulse rounded-xl bg-muted/50" />
      </div>
    </div>
  );
}

export default function ForumThreadDetailPage() {
  const params = useParams();
  const threadId = typeof params?.id === 'string' ? params.id : '';
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const isMobile = useIsMobile(768);

  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [currentUserProfile, setCurrentUserProfile] = useState<ForumAuthorProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const [thread, setThread] = useState<ForumThread | null>(null);
  const [replies, setReplies] = useState<ForumReply[]>([]);
  const [bounceKey, setBounceKey] = useState<string | null>(null);

  // Lightbox & Mobil Vaul Çekmeceler
  const [lightboxImage, setLightboxImage] = useState<{ src: string; alt: string } | null>(null);
  const [mobileThreadMenuOpen, setMobileThreadMenuOpen] = useState(false);
  const [mobileReplyMenu, setMobileReplyMenu] = useState<ForumReply | null>(null);
  const [reportTarget, setReportTarget] = useState<ReportModalTarget | null>(null);

  // Yanıt gönderme durumları
  const [submittingReply, setSubmittingReply] = useState(false);
  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [submittingNested, setSubmittingNested] = useState(false);

  // Admin moderasyon durumu
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingThread, setDeletingThread] = useState(false);

  // İlk konu oluşturma sonrası hafif konfeti kutlaması (?celebrate=1)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    if (url.searchParams.get('celebrate') === '1') {
      void fireSubtleConfetti();
      url.searchParams.delete('celebrate');
      window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    }
  }, []);

  const triggerBounce = (key: string) => {
    triggerHaptic(10);
    setBounceKey(key);
    window.setTimeout(() => {
      setBounceKey((current) => (current === key ? null : current));
    }, 340);
  };

  const fetchThreadDetail = useCallback(async () => {
    if (!threadId) return;
    setLoading(true);
    setNotFound(false);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const uid = session?.user?.id ?? null;
      setCurrentUserId(uid);

      const [threadRes, repliesRes, likesRes, bookmarkRes, myProfileRes] = await Promise.all([
        supabase
          .from('forum_threads')
          .select(
            'id, forum_id, author_id, title, content, media_url, file_url, file_name, is_anonymous, is_pinned, is_locked, created_at, updated_at'
          )
          .eq('id', threadId)
          .maybeSingle(),
        supabase
          .from('forum_replies')
          .select(
            'id, thread_id, author_id, parent_id, content, media_url, file_url, file_name, is_anonymous, created_at'
          )
          .eq('thread_id', threadId)
          .order('created_at', { ascending: true }),
        supabase.from('forum_likes').select('user_id').eq('thread_id', threadId),
        uid
          ? supabase
              .from('forum_bookmarks')
              .select('thread_id')
              .eq('thread_id', threadId)
              .eq('user_id', uid)
              .maybeSingle()
          : Promise.resolve({ data: null, error: null }),
        uid
          ? supabase
              .from('profiles')
              .select('id, name, avatar_url, university, department, platform_role, is_verified')
              .eq('id', uid)
              .maybeSingle()
          : Promise.resolve({ data: null, error: null }),
      ]);

      if (myProfileRes.data) {
        const myProf = myProfileRes.data as ForumAuthorProfile;
        setCurrentUserProfile({
          id: myProf.id,
          name: myProf.name,
          avatar_url: myProf.avatar_url,
          university: myProf.university,
          department: myProf.department,
          platform_role: myProf.platform_role,
          is_verified: myProf.is_verified,
        });
        setIsAdmin(isStaffPlatformRole(myProf.platform_role));
      } else {
        setCurrentUserProfile(null);
        setIsAdmin(false);
      }

      if (threadRes.error || !threadRes.data) {
        setNotFound(true);
        setThread(null);
        setReplies([]);
        return;
      }

      const rawThread = threadRes.data as ForumThread;
      const rawReplies = (repliesRes.data || []) as ForumReply[];
      const likesData = (likesRes.data || []) as { user_id: string }[];

      const authorIds = new Set<string>();
      if (!rawThread.is_anonymous && rawThread.author_id) {
        authorIds.add(rawThread.author_id);
      }
      for (const r of rawReplies) {
        if (!r.is_anonymous && r.author_id) {
          authorIds.add(r.author_id);
        }
      }

      const authorIdList = Array.from(authorIds);
      const [forumRes, profilesRes] = await Promise.all([
        rawThread.forum_id
          ? supabase
              .from('forums')
              .select('id, slug, name, description, creator_id, created_at')
              .eq('id', rawThread.forum_id)
              .maybeSingle()
          : Promise.resolve({ data: null, error: null }),
        authorIdList.length > 0
          ? supabase
              .from('profiles')
              .select('id, name, avatar_url, university, department, platform_role, is_verified')
              .in('id', authorIdList)
          : Promise.resolve({ data: [] as ForumAuthorProfile[], error: null }),
      ]);

      const profilesMap = new Map<string, ForumAuthorProfile>();
      for (const p of (profilesRes.data || []) as ForumAuthorProfile[]) {
        profilesMap.set(p.id, p);
      }

      const hydratedThread: ForumThread = {
        ...rawThread,
        is_anonymous: Boolean(rawThread.is_anonymous),
        is_pinned: Boolean(rawThread.is_pinned),
        is_locked: Boolean(rawThread.is_locked),
        forum: (forumRes.data as Forum | null) ?? null,
        author:
          !rawThread.is_anonymous && rawThread.author_id
            ? profilesMap.get(rawThread.author_id) ?? null
            : null,
        likes_count: likesData.length,
        replies_count: rawReplies.length,
        is_liked: Boolean(uid && likesData.some((l) => l.user_id === uid)),
        is_bookmarked: Boolean(bookmarkRes.data),
      };

      const hydratedReplies: ForumReply[] = rawReplies.map((r) => ({
        ...r,
        is_anonymous: Boolean(r.is_anonymous),
        author: !r.is_anonymous && r.author_id ? profilesMap.get(r.author_id) ?? null : null,
      }));

      setThread(hydratedThread);
      setReplies(hydratedReplies);
    } catch (err) {
      console.error('Thread detail fetch error:', err);
      toast.error('Konu yüklenirken bir hata oluştu.');
    } finally {
      setLoading(false);
    }
  }, [supabase, threadId]);

  useEffect(() => {
    void fetchThreadDetail();
  }, [fetchThreadDetail]);

  const replyTree = useMemo(() => buildReplyTree(replies), [replies]);

  const redirectToLogin = (reason: string) => {
    toast.info(reason);
    router.push('/login');
  };

  const handleOpenReport = (target: ReportModalTarget) => {
    if (!currentUserId) {
      redirectToLogin('Şikayet bildirmek için giriş yapmalısınız.');
      return;
    }
    setReportTarget(target);
  };

  // Beğen (Optimistic + Framer Motion + Haptic)
  const handleToggleLike = async () => {
    if (!thread) return;
    if (!currentUserId) {
      redirectToLogin('Beğenmek için giriş yapmalısınız.');
      return;
    }

    const wasLiked = Boolean(thread.is_liked);
    triggerBounce('like');

    setThread((prev) =>
      prev
        ? {
            ...prev,
            is_liked: !wasLiked,
            likes_count: Math.max(0, (prev.likes_count || 0) + (wasLiked ? -1 : 1)),
          }
        : prev
    );

    if (!wasLiked) {
      toast.success('Konu beğenildi');
    }

    const { error } = wasLiked
      ? await supabase
          .from('forum_likes')
          .delete()
          .eq('thread_id', thread.id)
          .eq('user_id', currentUserId)
      : await supabase
          .from('forum_likes')
          .insert({ thread_id: thread.id, user_id: currentUserId });

    if (error) {
      setThread((prev) =>
        prev
          ? {
              ...prev,
              is_liked: wasLiked,
              likes_count: Math.max(0, (prev.likes_count || 0) + (wasLiked ? 1 : -1)),
            }
          : prev
      );
      toast.error('Beğeni işlemi kaydedilemedi.');
    }
  };

  // Kaydet (Optimistic + Framer Motion + Haptic)
  const handleToggleBookmark = async () => {
    if (!thread) return;
    if (!currentUserId) {
      redirectToLogin('Konuyu kaydetmek için giriş yapmalısınız.');
      return;
    }

    const wasBookmarked = Boolean(thread.is_bookmarked);
    triggerBounce('bookmark');

    setThread((prev) => (prev ? { ...prev, is_bookmarked: !wasBookmarked } : prev));
    toast.success(wasBookmarked ? 'Kaydedilenlerden kaldırıldı' : 'Konu kaydedildi');

    const { error } = wasBookmarked
      ? await supabase
          .from('forum_bookmarks')
          .delete()
          .eq('thread_id', thread.id)
          .eq('user_id', currentUserId)
      : await supabase
          .from('forum_bookmarks')
          .insert({ thread_id: thread.id, user_id: currentUserId });

    if (error) {
      setThread((prev) => (prev ? { ...prev, is_bookmarked: wasBookmarked } : prev));
      toast.error('Kaydetme işlemi başarısız oldu.');
    }
  };

  // Bağlantıyı Kopyala
  const handleCopyLink = async (hash?: string) => {
    const base = `${window.location.origin}/forum/${threadId}`;
    const url = hash ? `${base}#${hash}` : base;
    try {
      await navigator.clipboard.writeText(url);
      triggerHaptic(8);
      toast.success('Bağlantı kopyalandı');
    } catch {
      toast.error('Bağlantı kopyalanamadı.');
    }
  };

  // Paylaş (Web Share API veya Pano)
  const handleShareThread = async () => {
    const url = `${window.location.origin}/forum/${threadId}`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function' && thread) {
      try {
        await navigator.share({ title: thread.title, url });
        return;
      } catch {
        return;
      }
    }
    await handleCopyLink();
  };

  const uploadReplyAttachment = async (file: File, folder: 'images' | 'files') => {
    if (!currentUserId) throw new Error('Oturum bulunamadı.');
    const safeName = sanitizeStorageFileName(file.name);
    const storagePath = `${currentUserId}/replies/${folder}/${Date.now()}-${safeName}`;

    const { error: uploadError } = await supabase.storage
      .from('forum-uploads')
      .upload(storagePath, file, {
        cacheControl: '3600',
        upsert: false,
      });

    if (uploadError) {
      throw new Error(uploadError.message);
    }

    const { data: publicUrlData } = supabase.storage
      .from('forum-uploads')
      .getPublicUrl(storagePath);

    return publicUrlData.publicUrl;
  };

  // Ortak yanıt ekleme (düz veya iç içe parent_id + isteğe bağlı görsel/dosya)
  const submitReplyWithAttachments = async (
    parentId: string | null,
    payload: ReplyComposerSubmitPayload
  ): Promise<boolean> => {
    if (!thread) return false;
    if (!currentUserId) {
      redirectToLogin('Yanıt yazmak için giriş yapmalısınız.');
      return false;
    }
    if (thread.is_locked) {
      toast.error('Bu konu kilitli olduğu için yeni yanıt eklenemez.');
      return false;
    }

    const trimmed = payload.content.trim();
    if (!trimmed && !payload.imageFile && !payload.attachmentFile) {
      toast.error('Lütfen bir metin, görsel veya dosya ekleyin.');
      return false;
    }

    const setBusy = parentId ? setSubmittingNested : setSubmittingReply;
    setBusy(true);

    try {
      const [uploadedMediaUrl, uploadedFileUrl] = await Promise.all([
        payload.imageFile
          ? uploadReplyAttachment(payload.imageFile, 'images')
          : Promise.resolve(null),
        payload.attachmentFile
          ? uploadReplyAttachment(payload.attachmentFile, 'files')
          : Promise.resolve(null),
      ]);

      const { data, error } = await supabase
        .from('forum_replies')
        .insert({
          thread_id: thread.id,
          author_id: currentUserId,
          parent_id: parentId,
          content: trimmed,
          media_url: uploadedMediaUrl,
          file_url: uploadedFileUrl,
          file_name: payload.attachmentFile ? payload.attachmentFile.name : null,
          is_anonymous: payload.isAnonymous,
        })
        .select(
          'id, thread_id, author_id, parent_id, content, media_url, file_url, file_name, is_anonymous, created_at'
        )
        .single();

      if (error || !data) {
        toast.error(error?.message || 'Yanıt gönderilemedi.');
        return false;
      }

      const newReply: ForumReply = {
        ...(data as ForumReply),
        is_anonymous: Boolean(data.is_anonymous),
        author: !data.is_anonymous ? currentUserProfile : null,
      };

      setReplies((prev) => [...prev, newReply]);
      if (parentId) {
        setReplyingToId(null);
      }
      triggerHaptic(10);
      toast.success('Yanıtınız eklendi');
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Dosya yüklenirken bir hata oluştu.';
      toast.error(msg);
      return false;
    } finally {
      setBusy(false);
    }
  };

  // Admin: Sabitle (Pin)
  const handleTogglePin = async () => {
    if (!thread || !isAdmin) return;
    const nextPinned = !thread.is_pinned;
    setThread((prev) => (prev ? { ...prev, is_pinned: nextPinned } : prev));

    const { error } = await supabase
      .from('forum_threads')
      .update({ is_pinned: nextPinned })
      .eq('id', thread.id);

    if (error) {
      setThread((prev) => (prev ? { ...prev, is_pinned: !nextPinned } : prev));
      toast.error('Sabitleme durumu güncellenemedi: ' + error.message);
      return;
    }
    toast.success(nextPinned ? 'Konu sabitlendi' : 'Konunun sabitlemesi kaldırıldı');
  };

  // Admin: Kilitle (Lock)
  const handleToggleLock = async () => {
    if (!thread || !isAdmin) return;
    const nextLocked = !thread.is_locked;
    setThread((prev) => (prev ? { ...prev, is_locked: nextLocked } : prev));

    const { error } = await supabase
      .from('forum_threads')
      .update({ is_locked: nextLocked })
      .eq('id', thread.id);

    if (error) {
      setThread((prev) => (prev ? { ...prev, is_locked: !nextLocked } : prev));
      toast.error('Kilit durumu güncellenemedi: ' + error.message);
      return;
    }
    if (nextLocked) setReplyingToId(null);
    toast.success(nextLocked ? 'Konu kilitlendi' : 'Konunun kilidi açıldı');
  };

  // Admin: Konuyu Sil
  const handleDeleteThread = async () => {
    if (!thread || !isAdmin) return;
    setDeletingThread(true);

    const { error } = await supabase.from('forum_threads').delete().eq('id', thread.id);

    setDeletingThread(false);
    if (error) {
      toast.error('Konu silinemedi: ' + error.message);
      return;
    }

    toast.success('Konu silindi');
    setDeleteDialogOpen(false);
    router.replace('/forum');
    router.refresh();
  };

  // Admin: Yanıtı Sil (Optimistic UI)
  const handleDeleteReply = async (replyId: string) => {
    if (!isAdmin) return;

    const previousReplies = replies;
    const toRemove = new Set<string>([replyId]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const r of previousReplies) {
        if (r.parent_id && toRemove.has(r.parent_id) && !toRemove.has(r.id)) {
          toRemove.add(r.id);
          changed = true;
        }
      }
    }

    setReplies((prev) => prev.filter((r) => !toRemove.has(r.id)));
    if (replyingToId && toRemove.has(replyingToId)) {
      setReplyingToId(null);
    }

    const { error } = await supabase.from('forum_replies').delete().eq('id', replyId);

    if (error) {
      setReplies(previousReplies);
      toast.error('Yanıt silinemedi: ' + error.message);
      return;
    }

    toast.success('Yanıt silindi');
  };

  const renderReplyNode = (reply: ForumReply, depth = 0) => {
    const replyAuthorName = reply.is_anonymous
      ? 'Anonim'
      : reply.author?.name || 'Unirny Üyesi';
    const isReplyingHere = replyingToId === reply.id;
    const indentClass =
      depth > 0
        ? 'ml-3 border-l-2 border-black/8 dark:border-white/10 pl-3 sm:ml-6 sm:pl-4'
        : '';

    return (
      <div key={reply.id} id={`reply-${reply.id}`} className={`space-y-3 ${indentClass}`}>
        <div className="rounded-2xl border border-black/5 dark:border-white/8 bg-card p-3.5 sm:p-4 shadow-[0_1px_2px_rgba(0,0,0,0.02)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
          <div className="mb-2 flex items-start justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              {reply.is_anonymous ? (
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                  <UserRound className="h-4 w-4" />
                </div>
              ) : reply.author_id ? (
                <Link href={`/users/${reply.author_id}`} className="shrink-0">
                  <Avatar className="h-7 w-7 ring-1 ring-black/5 dark:ring-white/10 transition-transform hover:scale-105">
                    {reply.author?.avatar_url && (
                      <AvatarImage
                        src={reply.author.avatar_url}
                        alt={replyAuthorName}
                        className="object-cover"
                      />
                    )}
                    <AvatarFallback className="bg-primary/12 text-[11px] font-semibold text-primary">
                      {getInitials(replyAuthorName)}
                    </AvatarFallback>
                  </Avatar>
                </Link>
              ) : (
                <Avatar className="h-7 w-7 shrink-0 ring-1 ring-black/5 dark:ring-white/10">
                  {reply.author?.avatar_url && (
                    <AvatarImage
                      src={reply.author.avatar_url}
                      alt={replyAuthorName}
                      className="object-cover"
                    />
                  )}
                  <AvatarFallback className="bg-primary/12 text-[11px] font-semibold text-primary">
                    {getInitials(replyAuthorName)}
                  </AvatarFallback>
                </Avatar>
              )}

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs sm:text-sm">
                  {!reply.is_anonymous && reply.author_id ? (
                    <Link
                      href={`/users/${reply.author_id}`}
                      className="inline-flex items-center gap-1 font-semibold tracking-tight text-foreground hover:text-primary transition-colors min-w-0"
                    >
                      <span className="truncate">{replyAuthorName}</span>
                      <VerifiedBadge
                        isVerified={reply.author?.is_verified}
                        platformRole={reply.author?.platform_role}
                        isAnonymous={reply.is_anonymous}
                        size="xs"
                      />
                    </Link>
                  ) : (
                    <span className="font-semibold tracking-tight text-foreground">
                      {replyAuthorName}
                    </span>
                  )}
                  <time
                    dateTime={reply.created_at}
                    title={formatFullDateTime(reply.created_at)}
                    className="text-xs text-muted-foreground tabular-nums"
                  >
                    · {formatRelativeTime(reply.created_at)}
                  </time>
                </div>
                {!reply.is_anonymous && reply.author?.university && (
                  <p className="text-[11px] text-muted-foreground truncate">
                    {reply.author.university}
                  </p>
                )}
              </div>
            </div>

            {/* Yorum Üç Nokta (...) Menüsü */}
            {isMobile ? (
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={() => setMobileReplyMenu(reply)}
                className="shrink-0 text-muted-foreground"
                aria-label="Yanıt seçenekleri"
              >
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            ) : (
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      className="shrink-0 text-muted-foreground hover:text-foreground"
                      aria-label="Yanıt seçenekleri"
                    />
                  }
                >
                  <MoreHorizontal className="h-4 w-4" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-44 rounded-xl p-1.5">
                  <DropdownMenuItem
                    onClick={() => void handleCopyLink(`reply-${reply.id}`)}
                    className="cursor-pointer rounded-lg py-2"
                  >
                    <Link2 className="h-4 w-4" />
                    Bağlantıyı Kopyala
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() =>
                      handleOpenReport({
                        targetType: 'forum_reply',
                        targetId: reply.id,
                        targetLabel: reply.content?.trim().slice(0, 90) || 'Forum Yanıtı',
                      })
                    }
                    className="cursor-pointer rounded-lg py-2 text-amber-700 dark:text-amber-400 focus:text-amber-700 dark:focus:text-amber-400"
                  >
                    <Flag className="h-4 w-4" />
                    Şikayet Et
                  </DropdownMenuItem>
                  {isAdmin && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        variant="destructive"
                        onClick={() => void handleDeleteReply(reply.id)}
                        className="cursor-pointer rounded-lg py-2"
                      >
                        <Trash2 className="h-4 w-4" />
                        Yanıtı Sil
                      </DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>

          {reply.content?.trim() && (
            <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground/90">
              {reply.content}
            </p>
          )}

          {/* Yanıt Görsel Önizleme (Tıklandığında Tam Ekran Lightbox Açar) */}
          {reply.media_url && (
            <button
              type="button"
              onClick={() =>
                setLightboxImage({
                  src: reply.media_url!,
                  alt: `${replyAuthorName} yanıt görseli`,
                })
              }
              className="group relative mt-2.5 inline-block max-w-full cursor-zoom-in overflow-hidden rounded-xl border border-black/5 dark:border-white/10 bg-muted/20 text-left"
              aria-label="Yanıt görselini büyüt"
            >
              <img
                src={reply.media_url}
                alt={`${replyAuthorName} yanıt görseli`}
                className="max-h-72 w-auto max-w-full object-contain transition-transform duration-300 group-hover:scale-[1.01]"
                loading="lazy"
              />
              <span className="pointer-events-none absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-lg border border-white/15 bg-black/55 px-2 py-0.5 text-[11px] font-medium text-white opacity-85 backdrop-blur-sm transition-opacity group-hover:opacity-100">
                <ZoomIn className="h-3 w-3" />
                Büyüt
              </span>
            </button>
          )}

          {/* Yanıt Dosya Eki Kartı */}
          {reply.file_url && (
            <FileAttachmentCard
              fileUrl={reply.file_url}
              fileName={getFileNameFromUrl(reply.file_url, reply.file_name)}
              className="mt-2.5"
            />
          )}

          {!thread?.is_locked && (
            <div className="mt-2.5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (!currentUserId) {
                    redirectToLogin('Yanıtlamak için giriş yapmalısınız.');
                    return;
                  }
                  setReplyingToId(isReplyingHere ? null : reply.id);
                }}
                className="inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-xl px-2.5 py-1 text-xs font-medium text-muted-foreground transition-all duration-150 hover:bg-muted hover:text-foreground active:scale-95"
              >
                <CornerDownRight className="h-3.5 w-3.5" />
                {isReplyingHere ? 'Vazgeç' : 'Yanıtla'}
              </button>
            </div>
          )}

          {isReplyingHere && !thread?.is_locked && (
            <ReplyComposer
              idPrefix={`nested-${reply.id}`}
              placeholder={`${replyAuthorName} kullanıcısına yanıt yaz...`}
              isLoggedIn={Boolean(currentUserId)}
              submitting={submittingNested}
              compact
              onCancel={() => setReplyingToId(null)}
              onSubmit={(payload) => submitReplyWithAttachments(reply.id, payload)}
            />
          )}
        </div>

        {reply.children && reply.children.length > 0 && (
          <div className="space-y-3">
            {reply.children.map((child) => renderReplyNode(child, Math.min(depth + 1, 3)))}
          </div>
        )}
      </div>
    );
  };

  if (loading) {
    return <ThreadDetailSkeleton />;
  }

  if (notFound || !thread) {
    return (
      <div className="container mx-auto max-w-2xl px-4 py-16 text-center">
        <Card className="border-dashed border-black/10 dark:border-white/10">
          <CardContent className="py-12 space-y-3">
            <h1 className="text-xl font-semibold tracking-tight">Konu Bulunamadı</h1>
            <p className="text-sm text-muted-foreground">
              Bu konu silinmiş olabilir veya bağlantı geçersizdir.
            </p>
            <Button render={<Link href="/forum" />} className="mt-2">
              Foruma Dön
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const threadAuthorName = thread.is_anonymous
    ? 'Anonim'
    : thread.author?.name || 'Unirny Üyesi';
  const downloadableFileName = getFileNameFromUrl(thread.file_url, thread.file_name);

  return (
    <div className="container mx-auto max-w-4xl px-4 py-6 sm:py-8 space-y-5">
      {/* Üst Geri Dönüş & Forum Rozeti */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/forum"
          className="inline-flex items-center gap-1.5 rounded-xl px-2 py-1.5 text-sm text-muted-foreground hover:bg-muted/70 hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Foruma Dön
        </Link>

        {thread.forum && (
          <Link href={`/forum?forum=${encodeURIComponent(thread.forum.id)}`}>
            <Badge
              variant="outline"
              className="rounded-full border-black/10 dark:border-white/10 hover:bg-muted transition-colors"
            >
              {thread.forum.name}
            </Badge>
          </Link>
        )}
      </div>

      {/* Konu Detay Kartı */}
      <Card>
        <CardContent className="p-5 sm:p-6 space-y-5">
          {/* Yazar, Durum Rozetleri & Üç Nokta (...) Menüsü */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              {thread.is_anonymous ? (
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                  <UserRound className="h-5 w-5" />
                </div>
              ) : thread.author_id ? (
                <Link href={`/users/${thread.author_id}`} className="shrink-0">
                  <Avatar className="h-10 w-10 ring-1 ring-black/5 dark:ring-white/10 transition-transform hover:scale-105">
                    {thread.author?.avatar_url && (
                      <AvatarImage
                        src={thread.author.avatar_url}
                        alt={threadAuthorName}
                        className="object-cover"
                      />
                    )}
                    <AvatarFallback className="bg-primary/12 text-sm font-semibold text-primary">
                      {getInitials(threadAuthorName)}
                    </AvatarFallback>
                  </Avatar>
                </Link>
              ) : (
                <Avatar className="h-10 w-10 shrink-0 ring-1 ring-black/5 dark:ring-white/10">
                  {thread.author?.avatar_url && (
                    <AvatarImage
                      src={thread.author.avatar_url}
                      alt={threadAuthorName}
                      className="object-cover"
                    />
                  )}
                  <AvatarFallback className="bg-primary/12 text-sm font-semibold text-primary">
                    {getInitials(threadAuthorName)}
                  </AvatarFallback>
                </Avatar>
              )}

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2">
                  {!thread.is_anonymous && thread.author_id ? (
                    <Link
                      href={`/users/${thread.author_id}`}
                      className="inline-flex items-center gap-1 font-semibold tracking-tight text-foreground hover:text-primary transition-colors min-w-0"
                    >
                      <span className="truncate">{threadAuthorName}</span>
                      <VerifiedBadge
                        isVerified={thread.author?.is_verified}
                        platformRole={thread.author?.platform_role}
                        isAnonymous={thread.is_anonymous}
                        size="sm"
                      />
                    </Link>
                  ) : (
                    <span className="font-semibold tracking-tight text-foreground">
                      {threadAuthorName}
                    </span>
                  )}
                </div>
                <p className="text-xs text-muted-foreground tabular-nums">
                  {!thread.is_anonymous && thread.author?.university
                    ? `${thread.author.university} · `
                    : ''}
                  <time
                    dateTime={thread.created_at}
                    title={formatFullDateTime(thread.created_at)}
                  >
                    {formatRelativeTime(thread.created_at)}
                  </time>
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {thread.is_pinned && (
                <Badge
                  variant="secondary"
                  className="gap-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-400"
                >
                  <Pin className="h-3 w-3" />
                  <span className="hidden sm:inline">Sabitlendi</span>
                </Badge>
              )}
              {thread.is_locked && (
                <Badge variant="outline" className="gap-1 rounded-full text-muted-foreground">
                  <Lock className="h-3 w-3" />
                  <span className="hidden sm:inline">Kilitli</span>
                </Badge>
              )}

              {/* Üç Nokta (...) Menüsü: Paylaş / Bağlantı Kopyala + Admin için Sabitle / Kilitle / Sil */}
              {isMobile ? (
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  onClick={() => setMobileThreadMenuOpen(true)}
                  aria-label="Konu seçenekleri"
                  className="text-muted-foreground"
                >
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              ) : (
                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        aria-label="Konu seçenekleri"
                        className="text-muted-foreground hover:text-foreground"
                      />
                    }
                  >
                    <MoreHorizontal className="h-4 w-4" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48 rounded-xl p-1.5">
                    <DropdownMenuItem
                      onClick={() => void handleCopyLink()}
                      className="cursor-pointer rounded-lg py-2"
                    >
                      <Link2 className="h-4 w-4" />
                      Bağlantıyı Kopyala
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => void handleShareThread()}
                      className="cursor-pointer rounded-lg py-2"
                    >
                      <Share2 className="h-4 w-4" />
                      Paylaş
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={() =>
                        handleOpenReport({
                          targetType: 'forum_thread',
                          targetId: thread.id,
                          targetLabel: thread.title,
                        })
                      }
                      className="cursor-pointer rounded-lg py-2 text-amber-700 dark:text-amber-400 focus:text-amber-700 dark:focus:text-amber-400"
                    >
                      <Flag className="h-4 w-4" />
                      Şikayet Et
                    </DropdownMenuItem>
                    {isAdmin && (
                      <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          onClick={() => void handleTogglePin()}
                          className="cursor-pointer rounded-lg py-2"
                        >
                          {thread.is_pinned ? (
                            <>
                              <PinOff className="h-4 w-4" />
                              Sabitlemeyi Kaldır
                            </>
                          ) : (
                            <>
                              <Pin className="h-4 w-4" />
                              Sabitle
                            </>
                          )}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => void handleToggleLock()}
                          className="cursor-pointer rounded-lg py-2"
                        >
                          {thread.is_locked ? (
                            <>
                              <Unlock className="h-4 w-4" />
                              Kilidi Aç
                            </>
                          ) : (
                            <>
                              <Lock className="h-4 w-4" />
                              Kilitle
                            </>
                          )}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          variant="destructive"
                          onClick={() => setDeleteDialogOpen(true)}
                          className="cursor-pointer rounded-lg py-2"
                        >
                          <Trash2 className="h-4 w-4" />
                          Konuyu Sil
                        </DropdownMenuItem>
                      </>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          </div>

          {/* Başlık ve İçerik */}
          <div className="space-y-3">
            <h1 className="text-xl font-bold leading-snug tracking-tight break-words sm:text-2xl">
              {thread.title}
            </h1>
            <div className="whitespace-pre-wrap break-words text-[15px] leading-relaxed text-foreground/90">
              {thread.content}
            </div>
          </div>

          {/* Görsel Önizleme (Tıklandığında Tam Ekran Lightbox Açar) */}
          {thread.media_url && (
            <button
              type="button"
              onClick={() =>
                setLightboxImage({ src: thread.media_url!, alt: thread.title })
              }
              className="group relative block w-full cursor-zoom-in overflow-hidden rounded-2xl border border-black/5 dark:border-white/10 bg-muted/20 text-left"
              aria-label="Görseli tam ekran büyüt"
            >
              <img
                src={thread.media_url}
                alt={thread.title}
                className="max-h-[520px] w-full object-contain transition-transform duration-300 group-hover:scale-[1.01]"
              />
              <span className="pointer-events-none absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/55 px-2.5 py-1 text-xs font-medium text-white opacity-85 backdrop-blur-sm transition-opacity group-hover:opacity-100">
                <ZoomIn className="h-3.5 w-3.5" />
                Büyüt
              </span>
            </button>
          )}

          {/* Şık Dosya Eki Kartı */}
          {thread.file_url && (
            <FileAttachmentCard
              fileUrl={thread.file_url}
              fileName={downloadableFileName}
            />
          )}

          {/* Sade Beğen & Kaydet Aksiyon Çubuğu */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-black/5 dark:border-white/5 pt-4">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant={thread.is_liked ? 'default' : 'outline'}
                size="sm"
                onClick={handleToggleLike}
                className={`min-h-10 gap-1.5 ${
                  thread.is_liked
                    ? 'bg-rose-600 text-white shadow-[0_2px_10px_-2px_rgba(225,29,72,0.45)] hover:bg-rose-700'
                    : ''
                }`}
              >
                <motion.span
                  animate={bounceKey === 'like' ? { scale: [1, 1.38, 0.9, 1] } : { scale: 1 }}
                  transition={{ duration: 0.3, ease: 'easeOut' }}
                  className="inline-flex"
                >
                  <Heart className={`h-4 w-4 ${thread.is_liked ? 'fill-current' : ''}`} />
                </motion.span>
                <span>Beğen</span>
                <span className="ml-0.5 rounded-full bg-black/10 px-1.5 py-0.5 text-xs font-semibold tabular-nums dark:bg-white/15">
                  {thread.likes_count || 0}
                </span>
              </Button>

              <Button
                type="button"
                variant={thread.is_bookmarked ? 'secondary' : 'outline'}
                size="sm"
                onClick={handleToggleBookmark}
                className="min-h-10 gap-1.5"
              >
                <motion.span
                  animate={bounceKey === 'bookmark' ? { scale: [1, 1.35, 0.9, 1] } : { scale: 1 }}
                  transition={{ duration: 0.3, ease: 'easeOut' }}
                  className="inline-flex"
                >
                  <Bookmark
                    className={`h-4 w-4 ${thread.is_bookmarked ? 'fill-current text-primary' : ''}`}
                  />
                </motion.span>
                <span>{thread.is_bookmarked ? 'Kaydedildi' : 'Kaydet'}</span>
              </Button>
            </div>

            <div className="flex items-center gap-1.5 text-sm text-muted-foreground tabular-nums">
              <MessageSquare className="h-4 w-4" />
              <span>{replies.length} yanıt</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Yanıtlar Bölümü */}
      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-lg tracking-tight tabular-nums">
            Yanıtlar ({replies.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {thread.is_locked ? (
            <div className="flex items-center gap-2.5 rounded-2xl border border-black/5 dark:border-white/5 bg-muted/40 p-4 text-sm text-muted-foreground">
              <Lock className="h-4 w-4 shrink-0" />
              <span>Bu konu yönetici tarafından kilitlenmiştir. Yeni yanıt eklenemez.</span>
            </div>
          ) : (
            <ReplyComposer
              idPrefix="main-reply"
              placeholder={
                currentUserId
                  ? 'Düşüncelerini veya yanıtını yaz...'
                  : 'Yanıt yazmak için giriş yapmalısınız...'
              }
              isLoggedIn={Boolean(currentUserId)}
              submitting={submittingReply}
              onSubmit={(payload) => submitReplyWithAttachments(null, payload)}
            />
          )}

          {replyTree.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-black/10 dark:border-white/10 py-10 px-4 text-center">
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
                <MessageSquare className="h-5 w-5" />
              </div>
              <p className="text-sm font-medium tracking-tight text-foreground">
                Henüz yanıt yazılmamış
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Tartışmayı başlatan ilk yanıtı sen bırakabilirsin.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {replyTree.map((reply) => renderReplyNode(reply, 0))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Mobil Vaul Konu Seçenekleri Çekmecesi */}
      <Drawer open={mobileThreadMenuOpen} onOpenChange={setMobileThreadMenuOpen}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle className="line-clamp-1">{thread.title}</DrawerTitle>
            <DrawerDescription>Paylaşım ve konu seçenekleri</DrawerDescription>
          </DrawerHeader>

          <GroupedCard>
            <GroupedRow
              icon={<Link2 className="h-4 w-4" />}
              title="Bağlantıyı Kopyala"
              description="Konu adresini panoya kopyala"
              showChevron={false}
              onClick={() => {
                setMobileThreadMenuOpen(false);
                void handleCopyLink();
              }}
            />
            <GroupedRow
              icon={<Share2 className="h-4 w-4" />}
              title="Paylaş"
              description="Konuyu arkadaşlarınla paylaş"
              showChevron={false}
              onClick={() => {
                setMobileThreadMenuOpen(false);
                void handleShareThread();
              }}
            />
            <GroupedRow
              icon={<Flag className="h-4 w-4 text-amber-600 dark:text-amber-400" />}
              iconClassName="bg-amber-500/12 text-amber-600 dark:text-amber-400"
              title={<span className="text-amber-700 dark:text-amber-400">Şikayet Et</span>}
              description="Uygunsuz içerik veya spam bildir"
              showChevron={false}
              onClick={() => {
                setMobileThreadMenuOpen(false);
                handleOpenReport({
                  targetType: 'forum_thread',
                  targetId: thread.id,
                  targetLabel: thread.title,
                });
              }}
            />
            {isAdmin && (
              <>
                <GroupedRow
                  icon={
                    thread.is_pinned ? (
                      <PinOff className="h-4 w-4" />
                    ) : (
                      <Pin className="h-4 w-4" />
                    )
                  }
                  title={thread.is_pinned ? 'Sabitlemeyi Kaldır' : 'Konuyu Sabitle'}
                  description="Admin moderasyonu"
                  showChevron={false}
                  onClick={() => {
                    setMobileThreadMenuOpen(false);
                    void handleTogglePin();
                  }}
                />
                <GroupedRow
                  icon={
                    thread.is_locked ? (
                      <Unlock className="h-4 w-4" />
                    ) : (
                      <Lock className="h-4 w-4" />
                    )
                  }
                  title={thread.is_locked ? 'Kilidi Aç' : 'Konuyu Kilitle'}
                  description="Yeni yanıtları aç veya kapat"
                  showChevron={false}
                  onClick={() => {
                    setMobileThreadMenuOpen(false);
                    void handleToggleLock();
                  }}
                />
                <GroupedRow
                  icon={<Trash2 className="h-4 w-4 text-destructive" />}
                  iconClassName="bg-destructive/10 text-destructive"
                  title={<span className="text-destructive">Konuyu Sil</span>}
                  description="Bu konuyu kalıcı olarak sil"
                  showChevron={false}
                  onClick={() => {
                    setMobileThreadMenuOpen(false);
                    setDeleteDialogOpen(true);
                  }}
                />
              </>
            )}
          </GroupedCard>
        </DrawerContent>
      </Drawer>

      {/* Mobil Vaul Yanıt Seçenekleri Çekmecesi */}
      <Drawer
        open={Boolean(mobileReplyMenu)}
        onOpenChange={(open) => {
          if (!open) setMobileReplyMenu(null);
        }}
      >
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>Yanıt Seçenekleri</DrawerTitle>
            <DrawerDescription>Bu yanıt için işlem seçin</DrawerDescription>
          </DrawerHeader>

          {mobileReplyMenu && (
            <GroupedCard>
              <GroupedRow
                icon={<Link2 className="h-4 w-4" />}
                title="Bağlantıyı Kopyala"
                description="Bu yanıtın doğrudan bağlantısını kopyala"
                showChevron={false}
                onClick={() => {
                  const rid = mobileReplyMenu.id;
                  setMobileReplyMenu(null);
                  void handleCopyLink(`reply-${rid}`);
                }}
              />
              <GroupedRow
                icon={<Flag className="h-4 w-4 text-amber-600 dark:text-amber-400" />}
                iconClassName="bg-amber-500/12 text-amber-600 dark:text-amber-400"
                title={<span className="text-amber-700 dark:text-amber-400">Şikayet Et</span>}
                description="Bu yanıtı moderasyona bildir"
                showChevron={false}
                onClick={() => {
                  const targetReply = mobileReplyMenu;
                  setMobileReplyMenu(null);
                  handleOpenReport({
                    targetType: 'forum_reply',
                    targetId: targetReply.id,
                    targetLabel: targetReply.content?.trim().slice(0, 90) || 'Forum Yanıtı',
                  });
                }}
              />
              {isAdmin && (
                <GroupedRow
                  icon={<Trash2 className="h-4 w-4 text-destructive" />}
                  iconClassName="bg-destructive/10 text-destructive"
                  title={<span className="text-destructive">Yanıtı Sil</span>}
                  description="Admin moderasyonu"
                  showChevron={false}
                  onClick={() => {
                    const rid = mobileReplyMenu.id;
                    setMobileReplyMenu(null);
                    void handleDeleteReply(rid);
                  }}
                />
              )}
            </GroupedCard>
          )}
        </DrawerContent>
      </Drawer>

      {/* Admin Konu Silme Onay Modalı */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent className="rounded-2xl border-black/5 dark:border-white/10">
          <DialogHeader>
            <DialogTitle className="tracking-tight">Konuyu Sil</DialogTitle>
            <DialogDescription>
              Bu konuyu ve altındaki tüm yanıtları kalıcı olarak silmek istediğinize emin misiniz? Bu işlem geri alınamaz.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteDialogOpen(false)}
              disabled={deletingThread}
            >
              Vazgeç
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleDeleteThread}
              disabled={deletingThread}
            >
              {deletingThread ? 'Siliniyor...' : 'Evet, Kalıcı Olarak Sil'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Şikayet Et Modalı / Mobil Çekmecesi */}
      <ReportModal
        open={Boolean(reportTarget)}
        onOpenChange={(open) => {
          if (!open) setReportTarget(null);
        }}
        targetType={reportTarget?.targetType ?? 'forum_thread'}
        targetId={reportTarget?.targetId ?? ''}
        targetLabel={reportTarget?.targetLabel}
      />

      {/* Tam Ekran Görsel Lightbox */}
      <ImageLightbox
        src={lightboxImage?.src ?? null}
        alt={lightboxImage?.alt}
        onClose={() => setLightboxImage(null)}
      />
    </div>
  );
}
