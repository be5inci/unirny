'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Bookmark,
  CornerDownRight,
  EyeOff,
  Heart,
  Loader2,
  Lock,
  MessageSquare,
  Pin,
  PinOff,
  Send,
  Share2,
  Shield,
  Trash2,
  Unlock,
  UserRound,
} from 'lucide-react';
import { toast } from 'sonner';
import { createClient } from '@/utils/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { FileAttachmentCard } from '@/components/forum/FileAttachmentCard';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  buildReplyTree,
  formatRelativeTime,
  getFileNameFromUrl,
  type Forum,
  type ForumAuthorProfile,
  type ForumReply,
  type ForumThread,
} from '@/lib/forum';

function ThreadDetailSkeleton() {
  return (
    <div className="container mx-auto max-w-4xl px-4 py-6 sm:py-8 space-y-5">
      <div className="h-5 w-28 animate-pulse rounded-md bg-muted" />
      <div className="rounded-2xl border border-black/5 dark:border-white/5 bg-card p-6 space-y-5">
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
      <div className="rounded-2xl border border-black/5 dark:border-white/5 bg-card p-6 space-y-4">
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

  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [currentUserProfile, setCurrentUserProfile] = useState<ForumAuthorProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const [thread, setThread] = useState<ForumThread | null>(null);
  const [replies, setReplies] = useState<ForumReply[]>([]);
  const [poppingAction, setPoppingAction] = useState<string | null>(null);

  // Ana yanıt formu
  const [replyContent, setReplyContent] = useState('');
  const [replyAnonymous, setReplyAnonymous] = useState(false);
  const [submittingReply, setSubmittingReply] = useState(false);

  // İç içe yanıt formu (parent_id)
  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [nestedContent, setNestedContent] = useState('');
  const [nestedAnonymous, setNestedAnonymous] = useState(false);
  const [submittingNested, setSubmittingNested] = useState(false);

  // Admin moderasyon durumu
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingThread, setDeletingThread] = useState(false);
  const [togglingPin, setTogglingPin] = useState(false);
  const [togglingLock, setTogglingLock] = useState(false);

  const triggerPop = (key: string) => {
    setPoppingAction(key);
    window.setTimeout(() => {
      setPoppingAction((current) => (current === key ? null : current));
    }, 320);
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
        supabase.from('forum_threads').select('*').eq('id', threadId).maybeSingle(),
        supabase
          .from('forum_replies')
          .select('*')
          .eq('thread_id', threadId)
          .order('created_at', { ascending: true }),
        supabase.from('forum_likes').select('user_id').eq('thread_id', threadId),
        uid
          ? supabase
              .from('forum_bookmarks')
              .select('id')
              .eq('thread_id', threadId)
              .eq('user_id', uid)
              .maybeSingle()
          : Promise.resolve({ data: null, error: null }),
        uid
          ? supabase
              .from('profiles')
              .select('id, name, avatar_url, university, department, platform_role')
              .eq('id', uid)
              .maybeSingle()
          : Promise.resolve({ data: null, error: null }),
      ]);

      if (myProfileRes.data) {
        const myProf = myProfileRes.data as ForumAuthorProfile & { platform_role?: string | null };
        setCurrentUserProfile({
          id: myProf.id,
          name: myProf.name,
          avatar_url: myProf.avatar_url,
          university: myProf.university,
          department: myProf.department,
        });
        setIsAdmin(myProf.platform_role === 'admin');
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
          ? supabase.from('forums').select('*').eq('id', rawThread.forum_id).maybeSingle()
          : Promise.resolve({ data: null, error: null }),
        authorIdList.length > 0
          ? supabase
              .from('profiles')
              .select('id, name, avatar_url, university, department')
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

  // Beğen (Optimistic + Micro-interaction)
  const handleToggleLike = async () => {
    if (!thread) return;
    if (!currentUserId) {
      redirectToLogin('Beğenmek için giriş yapmalısınız.');
      return;
    }

    const wasLiked = Boolean(thread.is_liked);
    triggerPop('like');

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

  // Kaydet (Optimistic + Micro-interaction)
  const handleToggleBookmark = async () => {
    if (!thread) return;
    if (!currentUserId) {
      redirectToLogin('Konuyu kaydetmek için giriş yapmalısınız.');
      return;
    }

    const wasBookmarked = Boolean(thread.is_bookmarked);
    triggerPop('bookmark');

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

  // Paylaş (Bağlantı Kopyala)
  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      triggerPop('share');
      toast.success('Bağlantı kopyalandı');
    } catch {
      toast.error('Bağlantı kopyalanamadı.');
    }
  };

  // Ana yanıt gönder
  const handleCreateReply = async (e: FormEvent) => {
    e.preventDefault();
    if (!thread) return;
    if (!currentUserId) {
      redirectToLogin('Yanıt yazmak için giriş yapmalısınız.');
      return;
    }
    if (thread.is_locked) {
      toast.error('Bu konu kilitli olduğu için yeni yanıt eklenemez.');
      return;
    }

    const trimmed = replyContent.trim();
    if (!trimmed) {
      toast.error('Lütfen bir yanıt yazın.');
      return;
    }

    setSubmittingReply(true);
    try {
      const { data, error } = await supabase
        .from('forum_replies')
        .insert({
          thread_id: thread.id,
          author_id: currentUserId,
          parent_id: null,
          content: trimmed,
          is_anonymous: replyAnonymous,
        })
        .select('*')
        .single();

      if (error || !data) {
        toast.error(error?.message || 'Yanıt gönderilemedi.');
        return;
      }

      const newReply: ForumReply = {
        ...(data as ForumReply),
        is_anonymous: Boolean(data.is_anonymous),
        author: !data.is_anonymous ? currentUserProfile : null,
      };

      setReplies((prev) => [...prev, newReply]);
      setReplyContent('');
      setReplyAnonymous(false);
      toast.success('Yanıtınız eklendi');
    } finally {
      setSubmittingReply(false);
    }
  };

  // İç içe yanıt gönder (parent_id)
  const handleCreateNestedReply = async (parentId: string, e: FormEvent) => {
    e.preventDefault();
    if (!thread) return;
    if (!currentUserId) {
      redirectToLogin('Yanıt yazmak için giriş yapmalısınız.');
      return;
    }
    if (thread.is_locked) {
      toast.error('Bu konu kilitli olduğu için yeni yanıt eklenemez.');
      return;
    }

    const trimmed = nestedContent.trim();
    if (!trimmed) {
      toast.error('Lütfen yanıtınızı yazın.');
      return;
    }

    setSubmittingNested(true);
    try {
      const { data, error } = await supabase
        .from('forum_replies')
        .insert({
          thread_id: thread.id,
          author_id: currentUserId,
          parent_id: parentId,
          content: trimmed,
          is_anonymous: nestedAnonymous,
        })
        .select('*')
        .single();

      if (error || !data) {
        toast.error(error?.message || 'Yanıt gönderilemedi.');
        return;
      }

      const newReply: ForumReply = {
        ...(data as ForumReply),
        is_anonymous: Boolean(data.is_anonymous),
        author: !data.is_anonymous ? currentUserProfile : null,
      };

      setReplies((prev) => [...prev, newReply]);
      setReplyingToId(null);
      setNestedContent('');
      setNestedAnonymous(false);
      toast.success('Yanıtınız eklendi');
    } finally {
      setSubmittingNested(false);
    }
  };

  // Admin: Sabitle (Pin)
  const handleTogglePin = async () => {
    if (!thread || !isAdmin) return;
    const nextPinned = !thread.is_pinned;
    setTogglingPin(true);
    setThread((prev) => (prev ? { ...prev, is_pinned: nextPinned } : prev));

    const { error } = await supabase
      .from('forum_threads')
      .update({ is_pinned: nextPinned })
      .eq('id', thread.id);

    setTogglingPin(false);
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
    setTogglingLock(true);
    setThread((prev) => (prev ? { ...prev, is_locked: nextLocked } : prev));

    const { error } = await supabase
      .from('forum_threads')
      .update({ is_locked: nextLocked })
      .eq('id', thread.id);

    setTogglingLock(false);
    if (error) {
      setThread((prev) => (prev ? { ...prev, is_locked: !nextLocked } : prev));
      toast.error('Kilit durumu güncellenemedi: ' + error.message);
      return;
    }
    if (nextLocked) {
      setReplyingToId(null);
    }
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
      <div key={reply.id} className={`space-y-3 ${indentClass}`}>
        <div className="rounded-2xl border border-black/5 dark:border-white/5 bg-card p-3.5 sm:p-4 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
          <div className="mb-2 flex items-start justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              {reply.is_anonymous ? (
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                  <UserRound className="h-4 w-4" />
                </div>
              ) : (
                <Avatar className="h-7 w-7 shrink-0 ring-1 ring-black/5 dark:ring-white/10">
                  <AvatarImage
                    src={
                      reply.author?.avatar_url ||
                      `https://ui-avatars.com/api/?name=${encodeURIComponent(replyAuthorName)}`
                    }
                    alt={replyAuthorName}
                  />
                  <AvatarFallback>{replyAuthorName.charAt(0).toUpperCase()}</AvatarFallback>
                </Avatar>
              )}

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs sm:text-sm">
                  {!reply.is_anonymous && reply.author_id ? (
                    <Link
                      href={`/profile/${reply.author_id}`}
                      className="font-semibold tracking-tight text-foreground hover:text-primary transition-colors truncate"
                    >
                      {replyAuthorName}
                    </Link>
                  ) : (
                    <span className="font-semibold tracking-tight text-foreground">
                      {replyAuthorName}
                    </span>
                  )}
                  <span className="text-xs text-muted-foreground tabular-nums">
                    · {formatRelativeTime(reply.created_at)}
                  </span>
                </div>
                {!reply.is_anonymous && reply.author?.university && (
                  <p className="text-[11px] text-muted-foreground truncate">
                    {reply.author.university}
                  </p>
                )}
              </div>
            </div>

            {isAdmin && (
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={() => handleDeleteReply(reply.id)}
                className="shrink-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                title="Yanıtı Sil (Admin)"
                aria-label="Yanıtı Sil"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>

          <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground/90">
            {reply.content}
          </p>

          {!thread?.is_locked && (
            <div className="mt-2.5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (!currentUserId) {
                    redirectToLogin('Yanıtlamak için giriş yapmalısınız.');
                    return;
                  }
                  if (isReplyingHere) {
                    setReplyingToId(null);
                  } else {
                    setReplyingToId(reply.id);
                    setNestedContent('');
                    setNestedAnonymous(false);
                  }
                }}
                className="inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-xl px-2.5 py-1 text-xs font-medium text-muted-foreground transition-all duration-150 hover:bg-muted hover:text-foreground active:scale-95"
              >
                <CornerDownRight className="h-3.5 w-3.5" />
                {isReplyingHere ? 'Vazgeç' : 'Yanıtla'}
              </button>
            </div>
          )}

          {isReplyingHere && !thread?.is_locked && (
            <form
              onSubmit={(e) => handleCreateNestedReply(reply.id, e)}
              className="mt-3 space-y-3 rounded-2xl border border-black/5 dark:border-white/10 bg-muted/35 p-3.5"
            >
              <Textarea
                value={nestedContent}
                onChange={(e) => setNestedContent(e.target.value)}
                placeholder={`${replyAuthorName} kullanıcısına yanıt yaz...`}
                rows={3}
                disabled={submittingNested}
                className="rounded-xl bg-background text-base sm:text-sm"
                required
              />
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2.5">
                  <Switch
                    id={`nested-anon-${reply.id}`}
                    checked={nestedAnonymous}
                    onCheckedChange={setNestedAnonymous}
                    disabled={submittingNested}
                    aria-label="Anonim olarak yanıtla"
                  />
                  <label
                    htmlFor={`nested-anon-${reply.id}`}
                    className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-muted-foreground"
                  >
                    <EyeOff className="h-3.5 w-3.5" />
                    Anonim olarak yanıtla
                  </label>
                </div>

                <div className="flex items-center justify-end gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setReplyingToId(null)}
                    disabled={submittingNested}
                  >
                    İptal
                  </Button>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={submittingNested || !nestedContent.trim()}
                    className="gap-1.5"
                  >
                    {submittingNested ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5" />
                    )}
                    Yanıtla
                  </Button>
                </div>
              </div>
            </form>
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

      {/* Admin Moderasyon Çubuğu (Yalnızca platform_role === 'admin') */}
      {isAdmin && (
        <Card className="border-red-500/25 bg-red-500/[0.04]">
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold tracking-tight text-red-600 dark:text-red-400">
              <Shield className="h-4 w-4 shrink-0" />
              Admin Moderasyonu
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleTogglePin}
                disabled={togglingPin}
                className="gap-1.5"
              >
                {thread.is_pinned ? (
                  <>
                    <PinOff className="h-3.5 w-3.5" />
                    Sabitlemeyi Kaldır
                  </>
                ) : (
                  <>
                    <Pin className="h-3.5 w-3.5" />
                    Sabitle
                  </>
                )}
              </Button>

              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleToggleLock}
                disabled={togglingLock}
                className="gap-1.5"
              >
                {thread.is_locked ? (
                  <>
                    <Unlock className="h-3.5 w-3.5" />
                    Kilidi Aç
                  </>
                ) : (
                  <>
                    <Lock className="h-3.5 w-3.5" />
                    Kilitle
                  </>
                )}
              </Button>

              <Button
                type="button"
                size="sm"
                variant="destructive"
                onClick={() => setDeleteDialogOpen(true)}
                className="gap-1.5"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Konuyu Sil
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Konu Detay Kartı */}
      <Card>
        <CardContent className="p-5 sm:p-6 space-y-5">
          {/* Yazar & Rozetler */}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              {thread.is_anonymous ? (
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                  <UserRound className="h-5 w-5" />
                </div>
              ) : (
                <Avatar className="h-10 w-10 shrink-0 ring-1 ring-black/5 dark:ring-white/10">
                  <AvatarImage
                    src={
                      thread.author?.avatar_url ||
                      `https://ui-avatars.com/api/?name=${encodeURIComponent(threadAuthorName)}`
                    }
                    alt={threadAuthorName}
                  />
                  <AvatarFallback>{threadAuthorName.charAt(0).toUpperCase()}</AvatarFallback>
                </Avatar>
              )}

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2">
                  {!thread.is_anonymous && thread.author_id ? (
                    <Link
                      href={`/profile/${thread.author_id}`}
                      className="font-semibold tracking-tight text-foreground hover:text-primary transition-colors truncate"
                    >
                      {threadAuthorName}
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
                  {formatRelativeTime(thread.created_at)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {thread.is_pinned && (
                <Badge
                  variant="secondary"
                  className="gap-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-400"
                >
                  <Pin className="h-3 w-3" />
                  Sabitlendi
                </Badge>
              )}
              {thread.is_locked && (
                <Badge variant="outline" className="gap-1 rounded-full text-muted-foreground">
                  <Lock className="h-3 w-3" />
                  Kilitli
                </Badge>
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

          {/* Görsel Önizleme */}
          {thread.image_url && (
            <div className="overflow-hidden rounded-2xl border border-black/5 dark:border-white/10 bg-muted/20">
              <a
                href={thread.image_url}
                target="_blank"
                rel="noopener noreferrer"
                className="block"
                title="Görseli yeni sekmede aç"
              >
                <img
                  src={thread.image_url}
                  alt={thread.title}
                  className="max-h-[520px] w-full object-contain"
                />
              </a>
            </div>
          )}

          {/* Şık Dosya Eki Kartı */}
          {thread.file_url && (
            <FileAttachmentCard
              fileUrl={thread.file_url}
              fileName={downloadableFileName}
            />
          )}

          {/* Beğen, Kaydet & Paylaş Aksiyon Çubuğu */}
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
                <Heart
                  className={`h-4 w-4 ${thread.is_liked ? 'fill-current' : ''} ${
                    poppingAction === 'like' ? 'animate-tactile-pop' : ''
                  }`}
                />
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
                <Bookmark
                  className={`h-4 w-4 ${thread.is_bookmarked ? 'fill-current text-primary' : ''} ${
                    poppingAction === 'bookmark' ? 'animate-tactile-pop' : ''
                  }`}
                />
                <span>{thread.is_bookmarked ? 'Kaydedildi' : 'Kaydet'}</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCopyLink}
                className="min-h-10 gap-1.5"
              >
                <Share2
                  className={`h-4 w-4 ${
                    poppingAction === 'share' ? 'animate-tactile-pop' : ''
                  }`}
                />
                <span className="hidden sm:inline">Paylaş</span>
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
          {/* Yeni Yanıt Yazma Alanı */}
          {thread.is_locked ? (
            <div className="flex items-center gap-2.5 rounded-2xl border border-black/5 dark:border-white/5 bg-muted/40 p-4 text-sm text-muted-foreground">
              <Lock className="h-4 w-4 shrink-0" />
              <span>Bu konu yönetici tarafından kilitlenmiştir. Yeni yanıt eklenemez.</span>
            </div>
          ) : (
            <form
              onSubmit={handleCreateReply}
              className="space-y-3.5 rounded-2xl border border-black/5 dark:border-white/5 bg-muted/25 p-4"
            >
              <Textarea
                value={replyContent}
                onChange={(e) => setReplyContent(e.target.value)}
                placeholder={
                  currentUserId
                    ? 'Düşüncelerini veya yanıtını yaz...'
                    : 'Yanıt yazmak için giriş yapmalısınız...'
                }
                rows={3}
                disabled={submittingReply}
                className="rounded-xl bg-background text-base sm:text-sm"
              />

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2.5">
                  <Switch
                    id="reply-anonymous-switch"
                    checked={replyAnonymous}
                    onCheckedChange={setReplyAnonymous}
                    disabled={submittingReply}
                    aria-label="Anonim olarak yanıtla"
                  />
                  <label
                    htmlFor="reply-anonymous-switch"
                    className="flex cursor-pointer items-center gap-1.5 text-sm font-medium text-muted-foreground"
                  >
                    <EyeOff className="h-4 w-4" />
                    Anonim olarak yanıtla
                  </label>
                </div>

                <Button
                  type="submit"
                  disabled={submittingReply || (Boolean(currentUserId) && !replyContent.trim())}
                  className="min-h-11 sm:min-h-10 gap-2"
                >
                  {submittingReply ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Gönderiliyor...
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4" />
                      Yanıtla
                    </>
                  )}
                </Button>
              </div>
            </form>
          )}

          {/* Yanıt Ağacı */}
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
    </div>
  );
}
