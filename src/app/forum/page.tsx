'use client';

import { Suspense, useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Bookmark,
  Clock,
  Flame,
  FolderPlus,
  Hash,
  Heart,
  Image as ImageIcon,
  Layers,
  Lock,
  MessageSquare,
  MessagesSquare,
  Paperclip,
  Pin,
  Plus,
  Search,
  Share2,
  UserRound,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { createClient } from '@/utils/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { GroupedCard, GroupedRow } from '@/components/ui/grouped-list';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  formatRelativeTime,
  slugifyForumName,
  type Forum,
  type ForumAuthorProfile,
  type ForumThread,
} from '@/lib/forum';

type SmartPill = 'all' | 'popular' | 'newest' | 'saved';

function ForumSkeletonList() {
  return (
    <div className="space-y-3">
      {[1, 2, 3, 4].map((i) => (
        <div
          key={i}
          className="rounded-2xl border border-black/5 dark:border-white/5 bg-card p-4 sm:p-5 space-y-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 animate-pulse rounded-full bg-muted" />
              <div className="space-y-1.5">
                <div className="h-3.5 w-28 animate-pulse rounded-md bg-muted" />
                <div className="h-2.5 w-20 animate-pulse rounded-md bg-muted/70" />
              </div>
            </div>
            <div className="h-5 w-20 animate-pulse rounded-full bg-muted/80" />
          </div>
          <div className="space-y-2">
            <div className="h-5 w-3/4 animate-pulse rounded-md bg-muted" />
            <div className="h-3.5 w-full animate-pulse rounded-md bg-muted/70" />
            <div className="h-3.5 w-2/3 animate-pulse rounded-md bg-muted/60" />
          </div>
          <div className="flex items-center justify-between border-t border-black/5 dark:border-white/5 pt-3">
            <div className="flex gap-2">
              <div className="h-7 w-14 animate-pulse rounded-lg bg-muted/70" />
              <div className="h-7 w-20 animate-pulse rounded-lg bg-muted/70" />
            </div>
            <div className="h-7 w-20 animate-pulse rounded-lg bg-muted/70" />
          </div>
        </div>
      ))}
    </div>
  );
}

function ForumPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabase = useMemo(() => createClient(), []);

  const initialForumParam = searchParams.get('forum') || 'all';
  const initialPillParam: SmartPill = searchParams.get('tab') === 'saved' ? 'saved' : 'all';

  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [forums, setForums] = useState<Forum[]>([]);
  const [threads, setThreads] = useState<ForumThread[]>([]);
  const [loading, setLoading] = useState(true);

  const [activePill, setActivePill] = useState<SmartPill>(initialPillParam);
  const [selectedForumId, setSelectedForumId] = useState<string>(initialForumParam);
  const [searchQuery, setSearchQuery] = useState('');
  const [poppingAction, setPoppingAction] = useState<string | null>(null);

  // Yeni Forum Oluştur Modal state
  const [createForumOpen, setCreateForumOpen] = useState(false);
  const [newForumName, setNewForumName] = useState('');
  const [newForumDesc, setNewForumDesc] = useState('');
  const [creatingForum, setCreatingForum] = useState(false);

  useEffect(() => {
    const paramForum = searchParams.get('forum');
    const paramTab = searchParams.get('tab');
    if (paramTab === 'saved') {
      setActivePill('saved');
      setSelectedForumId('all');
    } else if (paramForum) {
      setSelectedForumId(paramForum);
      setActivePill((prev) => (prev === 'saved' ? 'all' : prev));
    }
  }, [searchParams]);

  const triggerPop = (key: string) => {
    setPoppingAction(key);
    window.setTimeout(() => {
      setPoppingAction((current) => (current === key ? null : current));
    }, 320);
  };

  const fetchForumData = useCallback(async () => {
    setLoading(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const userId = session?.user?.id ?? null;
      setCurrentUserId(userId);

      const [forumsRes, threadsRes, likesRes, repliesRes, bookmarksRes] = await Promise.all([
        supabase.from('forums').select('*').order('created_at', { ascending: true }),
        supabase
          .from('forum_threads')
          .select('*')
          .order('is_pinned', { ascending: false })
          .order('created_at', { ascending: false })
          .limit(100),
        supabase.from('forum_likes').select('thread_id, user_id'),
        supabase.from('forum_replies').select('id, thread_id'),
        userId
          ? supabase.from('forum_bookmarks').select('thread_id').eq('user_id', userId)
          : Promise.resolve({ data: [] as { thread_id: string }[], error: null }),
      ]);

      if (forumsRes.error) {
        console.error('Forums fetch error:', forumsRes.error);
      }
      if (threadsRes.error) {
        console.error('Threads fetch error:', threadsRes.error);
      }

      const fetchedForums: Forum[] = (forumsRes.data || []) as Forum[];
      const rawThreads = (threadsRes.data || []) as ForumThread[];
      const likesData = (likesRes.data || []) as { thread_id: string; user_id: string }[];
      const repliesData = (repliesRes.data || []) as { id: string; thread_id: string }[];
      const bookmarksData = (bookmarksRes.data || []) as { thread_id: string }[];

      const authorIds = Array.from(
        new Set(
          rawThreads
            .filter((t) => !t.is_anonymous && t.author_id)
            .map((t) => t.author_id as string)
        )
      );

      const profilesMap = new Map<string, ForumAuthorProfile>();
      if (authorIds.length > 0) {
        const { data: profilesData } = await supabase
          .from('profiles')
          .select('id, name, avatar_url, university, department')
          .in('id', authorIds);

        for (const p of (profilesData || []) as ForumAuthorProfile[]) {
          profilesMap.set(p.id, p);
        }
      }

      const forumMap = new Map<string, Forum>();
      for (const f of fetchedForums) {
        forumMap.set(f.id, f);
      }

      const likeCountMap = new Map<string, number>();
      const likedByMe = new Set<string>();
      for (const l of likesData) {
        likeCountMap.set(l.thread_id, (likeCountMap.get(l.thread_id) || 0) + 1);
        if (userId && l.user_id === userId) {
          likedByMe.add(l.thread_id);
        }
      }

      const replyCountMap = new Map<string, number>();
      for (const r of repliesData) {
        replyCountMap.set(r.thread_id, (replyCountMap.get(r.thread_id) || 0) + 1);
      }

      const bookmarkedByMe = new Set<string>(bookmarksData.map((b) => b.thread_id));

      const hydratedThreads: ForumThread[] = rawThreads.map((t) => ({
        ...t,
        is_anonymous: Boolean(t.is_anonymous),
        is_pinned: Boolean(t.is_pinned),
        is_locked: Boolean(t.is_locked),
        forum: forumMap.get(t.forum_id) ?? null,
        author: !t.is_anonymous && t.author_id ? profilesMap.get(t.author_id) ?? null : null,
        likes_count: likeCountMap.get(t.id) || 0,
        replies_count: replyCountMap.get(t.id) || 0,
        is_liked: likedByMe.has(t.id),
        is_bookmarked: bookmarkedByMe.has(t.id),
      }));

      setForums(fetchedForums);
      setThreads(hydratedThreads);
    } catch (err) {
      console.error('Forum page load error:', err);
      toast.error('Forum verileri yüklenirken bir hata oluştu.');
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    void fetchForumData();
  }, [fetchForumData]);

  const threadCountByForum = useMemo(() => {
    const counts = new Map<string, number>();
    for (const t of threads) {
      counts.set(t.forum_id, (counts.get(t.forum_id) || 0) + 1);
    }
    return counts;
  }, [threads]);

  const savedCount = useMemo(
    () => threads.filter((t) => t.is_bookmarked).length,
    [threads]
  );

  const activeForum = useMemo(
    () => forums.find((f) => f.id === selectedForumId) ?? null,
    [forums, selectedForumId]
  );

  const filteredThreads = useMemo(() => {
    let list = threads;

    if (activePill === 'saved') {
      list = list.filter((t) => t.is_bookmarked);
    }

    if (selectedForumId !== 'all') {
      list = list.filter((t) => t.forum_id === selectedForumId);
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.content.toLowerCase().includes(q) ||
          (t.forum?.name || '').toLowerCase().includes(q)
      );
    }

    return [...list].sort((a, b) => {
      if (activePill !== 'newest' && a.is_pinned !== b.is_pinned) {
        return a.is_pinned ? -1 : 1;
      }

      if (activePill === 'popular') {
        const scoreA = (a.likes_count || 0) * 2 + (a.replies_count || 0);
        const scoreB = (b.likes_count || 0) * 2 + (b.replies_count || 0);
        if (scoreB !== scoreA) return scoreB - scoreA;
      }

      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [threads, activePill, selectedForumId, searchQuery]);

  const handleOpenCreateForum = () => {
    if (!currentUserId) {
      toast.info('Yeni forum oluşturmak için giriş yapmalısınız.');
      router.push('/login');
      return;
    }
    setCreateForumOpen(true);
  };

  const handleSelectPill = (pill: SmartPill) => {
    if (pill === 'saved' && !currentUserId) {
      toast.info('Kaydedilen konularınızı görmek için giriş yapmalısınız.');
      router.push('/login');
      return;
    }
    setActivePill(pill);
    if (pill === 'saved') {
      setSelectedForumId('all');
    }
  };

  const handleNewThreadClick = () => {
    if (!currentUserId) {
      toast.info('Yeni konu açmak için giriş yapmalısınız.');
      router.push('/login');
      return;
    }
    const target =
      selectedForumId !== 'all'
        ? `/forum/new?forum=${encodeURIComponent(selectedForumId)}`
        : '/forum/new';
    router.push(target);
  };

  const handleCreateForum = async (e: FormEvent) => {
    e.preventDefault();
    if (!currentUserId) {
      router.push('/login');
      return;
    }

    const trimmedName = newForumName.trim();
    const trimmedDesc = newForumDesc.trim();
    if (trimmedName.length < 2) {
      toast.error('Forum adı en az 2 karakter olmalıdır.');
      return;
    }

    setCreatingForum(true);
    try {
      const baseSlug = slugifyForumName(trimmedName);
      const payload: Record<string, unknown> = {
        name: trimmedName,
        slug: baseSlug,
        description: trimmedDesc || null,
        created_by: currentUserId,
      };

      let { data, error } = await supabase.from('forums').insert(payload).select().single();

      if (error && error.code === '23505') {
        payload.slug = `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`;
        const retry = await supabase.from('forums').insert(payload).select().single();
        data = retry.data;
        error = retry.error;
      }

      if (error && error.code === '42703') {
        const msg = (error.message || '').toLowerCase();
        const fallbackPayload: Record<string, unknown> = {
          name: trimmedName,
          description: trimmedDesc || null,
        };
        if (!msg.includes('slug')) fallbackPayload.slug = payload.slug;
        if (!msg.includes('created_by')) fallbackPayload.created_by = currentUserId;
        const retry = await supabase.from('forums').insert(fallbackPayload).select().single();
        data = retry.data;
        error = retry.error;
      }

      if (error || !data) {
        toast.error(error?.message || 'Forum oluşturulamadı.');
        return;
      }

      const created = data as Forum;
      setForums((prev) => [...prev, created]);
      setSelectedForumId(created.id);
      setActivePill('all');
      setNewForumName('');
      setNewForumDesc('');
      setCreateForumOpen(false);
      toast.success(`"${created.name}" forumu oluşturuldu`);
    } catch {
      toast.error('Forum oluşturulurken beklenmeyen bir hata oluştu.');
    } finally {
      setCreatingForum(false);
    }
  };

  const handleToggleLike = async (thread: ForumThread, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (!currentUserId) {
      toast.info('Beğenmek için giriş yapmalısınız.');
      router.push('/login');
      return;
    }

    const wasLiked = Boolean(thread.is_liked);
    triggerPop(`like-${thread.id}`);

    setThreads((prev) =>
      prev.map((t) =>
        t.id === thread.id
          ? {
              ...t,
              is_liked: !wasLiked,
              likes_count: Math.max(0, (t.likes_count || 0) + (wasLiked ? -1 : 1)),
            }
          : t
      )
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
      setThreads((prev) =>
        prev.map((t) =>
          t.id === thread.id
            ? {
                ...t,
                is_liked: wasLiked,
                likes_count: Math.max(0, (t.likes_count || 0) + (wasLiked ? 1 : -1)),
              }
            : t
        )
      );
      toast.error('Beğeni işlemi kaydedilemedi.');
    }
  };

  const handleToggleBookmark = async (thread: ForumThread, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (!currentUserId) {
      toast.info('Konuları kaydetmek için giriş yapmalısınız.');
      router.push('/login');
      return;
    }

    const wasBookmarked = Boolean(thread.is_bookmarked);
    triggerPop(`bookmark-${thread.id}`);

    setThreads((prev) =>
      prev.map((t) => (t.id === thread.id ? { ...t, is_bookmarked: !wasBookmarked } : t))
    );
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
      setThreads((prev) =>
        prev.map((t) => (t.id === thread.id ? { ...t, is_bookmarked: wasBookmarked } : t))
      );
      toast.error('Kaydetme işlemi başarısız oldu.');
    }
  };

  const handleShareThread = async (threadId: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const url = `${window.location.origin}/forum/${threadId}`;
    try {
      await navigator.clipboard.writeText(url);
      triggerPop(`share-${threadId}`);
      toast.success('Bağlantı kopyalandı');
    } catch {
      toast.error('Bağlantı kopyalanamadı.');
    }
  };

  const smartPills: { id: SmartPill; label: string; icon: typeof Layers; badge?: number }[] = [
    { id: 'all', label: 'Tümü', icon: Layers, badge: threads.length },
    { id: 'popular', label: 'Popüler', icon: Flame },
    { id: 'newest', label: 'Yeni', icon: Clock },
    {
      id: 'saved',
      label: 'Kaydedilenler',
      icon: Bookmark,
      badge: currentUserId ? savedCount : undefined,
    },
  ];

  return (
    <div className="container mx-auto max-w-6xl px-4 py-6 sm:py-8">
      {/* Üst Başlık ve Ana Aksiyonlar */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 rounded-full border border-black/5 dark:border-white/10 bg-muted/50 px-3 py-1 text-xs font-medium text-muted-foreground">
            <MessagesSquare className="h-3.5 w-3.5 text-primary" />
            Unirny Topluluk Forumu
          </div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Forum</h1>
          <p className="text-sm text-muted-foreground">
            Dersler, kampüs hayatı, projeler ve merak ettiklerin hakkında sohbet başlat.
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Button
            type="button"
            variant="outline"
            onClick={handleOpenCreateForum}
            className="min-h-11 sm:min-h-10 gap-2"
          >
            <FolderPlus className="h-4 w-4" />
            Yeni Forum Oluştur
          </Button>
          <Button
            type="button"
            onClick={handleNewThreadClick}
            className="min-h-11 sm:min-h-10 gap-2"
          >
            <Plus className="h-4 w-4" />
            Yeni Konu Aç
          </Button>
        </div>
      </div>

      {/* Yatay Kaydırılabilir Akıllı Filtre Hapları (Tümü, Popüler, Yeni, Kaydedilenler) */}
      <div className="mb-5 flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {smartPills.map((pill) => {
          const Icon = pill.icon;
          const isActive = activePill === pill.id;
          return (
            <button
              key={pill.id}
              type="button"
              onClick={() => handleSelectPill(pill.id)}
              className={`inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-2 rounded-full border px-4 text-sm font-medium transition-all duration-150 ease-out active:scale-[0.97] ${
                isActive
                  ? 'border-transparent bg-primary text-primary-foreground shadow-[0_2px_10px_-2px_color-mix(in_oklch,var(--primary)_45%,transparent)]'
                  : 'border-black/5 dark:border-white/10 bg-card text-muted-foreground hover:bg-muted/70 hover:text-foreground'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{pill.label}</span>
              {typeof pill.badge === 'number' && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                    isActive
                      ? 'bg-primary-foreground/20 text-primary-foreground'
                      : 'bg-muted text-muted-foreground'
                  }`}
                >
                  {pill.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Mobil Forum Seçici Şeridi */}
      {forums.length > 0 && (
        <div className="mb-5 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 lg:hidden">
          <button
            type="button"
            onClick={() => setSelectedForumId('all')}
            className={`inline-flex min-h-8 shrink-0 items-center gap-1 rounded-xl border px-3 text-xs font-medium transition-all duration-150 active:scale-[0.97] ${
              selectedForumId === 'all'
                ? 'border-primary/30 bg-primary/10 text-primary font-semibold'
                : 'border-black/5 dark:border-white/10 bg-card text-muted-foreground'
            }`}
          >
            Tüm Alanlar
          </button>
          {forums.map((forum) => {
            const selected = selectedForumId === forum.id;
            return (
              <button
                key={forum.id}
                type="button"
                onClick={() => {
                  setSelectedForumId(forum.id);
                  if (activePill === 'saved') setActivePill('all');
                }}
                className={`inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-all duration-150 active:scale-[0.97] ${
                  selected
                    ? 'border-primary/30 bg-primary/10 text-primary font-semibold'
                    : 'border-black/5 dark:border-white/10 bg-card text-muted-foreground'
                }`}
              >
                <span className="max-w-[140px] truncate">{forum.name}</span>
                <span className="tabular-nums opacity-75">
                  {threadCountByForum.get(forum.id) || 0}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Sol Kenar Çubuğu (Instagram Ayarlar Tarzı Gruplanmış Kartlar) */}
        <aside className="hidden lg:col-span-4 lg:block xl:col-span-3">
          <div className="sticky top-20 space-y-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Konuşma Alanları
                </h2>
                <button
                  type="button"
                  onClick={handleOpenCreateForum}
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Yeni
                </button>
              </div>

              {loading ? (
                <div className="rounded-2xl border border-black/5 dark:border-white/5 bg-card p-3 space-y-2.5">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="flex items-center gap-3">
                      <div className="h-9 w-9 animate-pulse rounded-xl bg-muted" />
                      <div className="flex-1 space-y-1.5">
                        <div className="h-3.5 w-24 animate-pulse rounded bg-muted" />
                        <div className="h-2.5 w-32 animate-pulse rounded bg-muted/70" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <GroupedCard className="max-h-[65vh] overflow-y-auto">
                  <GroupedRow
                    icon={<Layers className="h-4 w-4" />}
                    title="Tüm Forumlar"
                    description="Bütün konuşma alanlarını gör"
                    active={selectedForumId === 'all' && activePill !== 'saved'}
                    onClick={() => {
                      setSelectedForumId('all');
                      if (activePill === 'saved') setActivePill('all');
                    }}
                    right={
                      <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold tabular-nums text-muted-foreground">
                        {threads.length}
                      </span>
                    }
                  />

                  {forums.length === 0 ? (
                    <div className="p-5 text-center">
                      <p className="text-xs text-muted-foreground">
                        Henüz konuşma alanı açılmamış.
                      </p>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={handleOpenCreateForum}
                        className="mt-3 gap-1.5"
                      >
                        <FolderPlus className="h-3.5 w-3.5" />
                        İlk Forumu Aç
                      </Button>
                    </div>
                  ) : (
                    forums.map((forum) => {
                      const isSelected = selectedForumId === forum.id && activePill !== 'saved';
                      return (
                        <GroupedRow
                          key={forum.id}
                          icon={<Hash className="h-4 w-4" />}
                          title={forum.name}
                          description={forum.description || 'Tartışma ve paylaşımlar'}
                          active={isSelected}
                          onClick={() => {
                            setSelectedForumId(forum.id);
                            if (activePill === 'saved') setActivePill('all');
                          }}
                          right={
                            <span
                              className={`rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${
                                isSelected
                                  ? 'bg-primary/15 text-primary'
                                  : 'bg-muted text-muted-foreground'
                              }`}
                            >
                              {threadCountByForum.get(forum.id) || 0}
                            </span>
                          }
                        />
                      );
                    })
                  )}
                </GroupedCard>
              )}
            </div>
          </div>
        </aside>

        {/* Sağ Ana Alan: Arama + Aktif Bağlam + Konu Kartları */}
        <main className="space-y-4 lg:col-span-8 xl:col-span-9">
          {/* Arama Çubuğu */}
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Konu başlığı, içerik veya forum ara..."
              className="h-11 rounded-2xl border-black/5 dark:border-white/10 bg-card pl-10 pr-9 text-base sm:text-sm shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute top-1/2 right-2.5 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                aria-label="Aramayı temizle"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Aktif Forum veya Kaydedilenler Bilgi Bandı */}
          {activePill === 'saved' ? (
            <Card className="border-primary/15 bg-primary/[0.04]">
              <CardContent className="flex flex-col gap-2.5 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="flex items-center gap-2 font-semibold tracking-tight">
                    <Bookmark className="h-4 w-4 text-primary" />
                    Kaydedilen Konularım
                  </h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Daha sonra dönmek için işaretlediğin tüm konular burada toplanır.
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setActivePill('all')}
                >
                  Tüm Konulara Dön
                </Button>
              </CardContent>
            </Card>
          ) : activeForum ? (
            <Card className="border-primary/15 bg-primary/[0.04]">
              <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="font-semibold tracking-tight break-words">
                      {activeForum.name}
                    </h2>
                    <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold tabular-nums text-primary">
                      {threadCountByForum.get(activeForum.id) || 0}
                    </span>
                  </div>
                  {activeForum.description && (
                    <p className="mt-0.5 text-xs text-muted-foreground break-words">
                      {activeForum.description}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setSelectedForumId('all')}
                  >
                    Tümü
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleNewThreadClick}
                    className="gap-1.5"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Bu Forumda Konu Aç
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : null}

          {/* Konu Listesi / Skeleton / Boş Durum */}
          {loading ? (
            <ForumSkeletonList />
          ) : filteredThreads.length === 0 ? (
            <Card className="border-dashed border-black/10 dark:border-white/10">
              <CardContent className="flex flex-col items-center justify-center px-6 py-14 text-center">
                <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                  {activePill === 'saved' ? (
                    <Bookmark className="h-6 w-6" />
                  ) : (
                    <MessagesSquare className="h-6 w-6" />
                  )}
                </div>
                <h3 className="text-base font-semibold tracking-tight">
                  {activePill === 'saved'
                    ? 'Henüz kaydettiğin bir konu yok'
                    : searchQuery.trim()
                      ? 'Aramanla eşleşen konu bulamadık'
                      : 'Bu alanda sessizlik hakim'}
                </h3>
                <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">
                  {activePill === 'saved'
                    ? 'Faydalı bulduğun konuların altındaki Kaydet butonuna dokunarak burada kolayca saklayabilirsin.'
                    : searchQuery.trim()
                      ? 'Farklı anahtar kelimeler deneyebilir veya aradığın soruyu yeni bir konu olarak sorabilirsin.'
                      : 'İlk adımı atıp kampüsle paylaşmak istediğin soruyu veya fikri başlatabilirsin.'}
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                  {activePill === 'saved' ? (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setActivePill('all')}
                    >
                      Konulara Göz At
                    </Button>
                  ) : (
                    <>
                      {searchQuery.trim() && (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setSearchQuery('')}
                        >
                          Aramayı Temizle
                        </Button>
                      )}
                      <Button type="button" onClick={handleNewThreadClick} className="gap-2">
                        <Plus className="h-4 w-4" />
                        İlk konuyu sen aç
                      </Button>
                    </>
                  )}
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {filteredThreads.map((thread) => {
                const authorName = thread.is_anonymous
                  ? 'Anonim'
                  : thread.author?.name || 'Unirny Üyesi';

                return (
                  <Link
                    key={thread.id}
                    href={`/forum/${thread.id}`}
                    className="block group"
                  >
                    <Card className="transition-all duration-150 hover:border-primary/25 hover:shadow-[0_4px_16px_-6px_rgba(0,0,0,0.08)] dark:hover:shadow-[0_4px_16px_-6px_rgba(0,0,0,0.45)] active:scale-[0.995]">
                      <CardContent className="p-4 sm:p-5">
                        {/* Üst Rozetler & Yazar */}
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2.5">
                            {thread.is_anonymous ? (
                              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                                <UserRound className="h-4 w-4" />
                              </div>
                            ) : (
                              <Avatar className="h-8 w-8 shrink-0 ring-1 ring-black/5 dark:ring-white/10">
                                <AvatarImage
                                  src={
                                    thread.author?.avatar_url ||
                                    `https://ui-avatars.com/api/?name=${encodeURIComponent(authorName)}`
                                  }
                                  alt={authorName}
                                />
                                <AvatarFallback>{authorName.charAt(0).toUpperCase()}</AvatarFallback>
                              </Avatar>
                            )}

                            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                              <span className="font-semibold tracking-tight text-foreground truncate">
                                {authorName}
                              </span>
                              {!thread.is_anonymous && thread.author?.university && (
                                <span className="hidden text-muted-foreground sm:inline truncate max-w-[180px]">
                                  · {thread.author.university}
                                </span>
                              )}
                              <span className="text-muted-foreground tabular-nums">
                                · {formatRelativeTime(thread.created_at)}
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            {thread.is_pinned && (
                              <Badge
                                variant="secondary"
                                className="gap-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-400"
                              >
                                <Pin className="h-3 w-3" />
                                Sabit
                              </Badge>
                            )}
                            {thread.is_locked && (
                              <Badge variant="outline" className="gap-1 rounded-full text-muted-foreground">
                                <Lock className="h-3 w-3" />
                                Kilitli
                              </Badge>
                            )}
                            {thread.forum && (
                              <Badge
                                variant="outline"
                                className="max-w-[160px] truncate rounded-full border-black/8 dark:border-white/10"
                              >
                                {thread.forum.name}
                              </Badge>
                            )}
                          </div>
                        </div>

                        {/* Başlık & Özet */}
                        <div className="flex items-start justify-between gap-4">
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <h3 className="text-base font-semibold leading-snug tracking-tight text-foreground group-hover:text-primary transition-colors break-words sm:text-[17px]">
                              {thread.title}
                            </h3>
                            <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground whitespace-pre-wrap break-words">
                              {thread.content}
                            </p>
                          </div>

                          {thread.image_url && (
                            <div className="hidden h-20 w-24 shrink-0 overflow-hidden rounded-xl border border-black/5 dark:border-white/10 bg-muted/30 sm:block">
                              <img
                                src={thread.image_url}
                                alt=""
                                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                loading="lazy"
                              />
                            </div>
                          )}
                        </div>

                        {/* Alt Aksiyon Çubuğu (Optimistic + Tactile Pop + tabular-nums) */}
                        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-black/5 dark:border-white/5 pt-3 text-xs text-muted-foreground">
                          <div className="flex items-center gap-1 sm:gap-1.5">
                            <button
                              type="button"
                              onClick={(e) => handleToggleLike(thread, e)}
                              className={`inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-xl px-2.5 py-1 transition-all duration-150 hover:bg-muted active:scale-95 ${
                                thread.is_liked
                                  ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 font-semibold'
                                  : ''
                              }`}
                            >
                              <Heart
                                className={`h-4 w-4 ${thread.is_liked ? 'fill-current' : ''} ${
                                  poppingAction === `like-${thread.id}` ? 'animate-tactile-pop' : ''
                                }`}
                              />
                              <span className="tabular-nums">{thread.likes_count || 0}</span>
                            </button>

                            <span className="inline-flex min-h-8 items-center gap-1.5 rounded-xl px-2.5 py-1">
                              <MessageSquare className="h-4 w-4" />
                              <span className="tabular-nums">{thread.replies_count || 0}</span>
                              <span className="hidden sm:inline">yanıt</span>
                            </span>

                            {thread.image_url && (
                              <span className="inline-flex items-center gap-1 rounded-lg bg-muted/70 px-2 py-1 text-[11px] sm:hidden">
                                <ImageIcon className="h-3.5 w-3.5" />
                                Görsel
                              </span>
                            )}

                            {thread.file_url && (
                              <span className="inline-flex items-center gap-1 rounded-lg bg-muted/70 px-2 py-1 text-[11px]">
                                <Paperclip className="h-3.5 w-3.5" />
                                Dosya Eki
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={(e) => handleShareThread(thread.id, e)}
                              className="inline-flex min-h-8 cursor-pointer items-center justify-center rounded-xl px-2 py-1 transition-all duration-150 hover:bg-muted hover:text-foreground active:scale-95"
                              aria-label="Bağlantıyı kopyala"
                              title="Bağlantıyı kopyala"
                            >
                              <Share2
                                className={`h-4 w-4 ${
                                  poppingAction === `share-${thread.id}` ? 'animate-tactile-pop' : ''
                                }`}
                              />
                            </button>

                            <button
                              type="button"
                              onClick={(e) => handleToggleBookmark(thread, e)}
                              className={`inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-xl px-2.5 py-1 transition-all duration-150 hover:bg-muted active:scale-95 ${
                                thread.is_bookmarked
                                  ? 'bg-primary/10 text-primary font-semibold'
                                  : ''
                              }`}
                              aria-label={thread.is_bookmarked ? 'Kaydı kaldır' : 'Kaydet'}
                            >
                              <Bookmark
                                className={`h-4 w-4 ${thread.is_bookmarked ? 'fill-current' : ''} ${
                                  poppingAction === `bookmark-${thread.id}`
                                    ? 'animate-tactile-pop'
                                    : ''
                                }`}
                              />
                              <span>{thread.is_bookmarked ? 'Kaydedildi' : 'Kaydet'}</span>
                            </button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                );
              })}
            </div>
          )}
        </main>
      </div>

      {/* Yeni Forum Oluştur Modalı */}
      <Dialog open={createForumOpen} onOpenChange={setCreateForumOpen}>
        <DialogContent className="rounded-2xl border-black/5 dark:border-white/10">
          <DialogHeader>
            <DialogTitle className="tracking-tight">Yeni Forum Oluştur</DialogTitle>
            <DialogDescription>
              Kampüsteki ortak ilgi alanları veya dersler için yeni bir konuşma alanı açın.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateForum} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="forum-name">Forum Adı</Label>
              <Input
                id="forum-name"
                value={newForumName}
                onChange={(e) => setNewForumName(e.target.value)}
                placeholder="Örn. Bilgisayar Mühendisliği, Yurt Hayatı, Staj & Kariyer"
                maxLength={80}
                className="rounded-xl text-base sm:text-sm"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="forum-description">Açıklama (İsteğe bağlı)</Label>
              <Textarea
                id="forum-description"
                value={newForumDesc}
                onChange={(e) => setNewForumDesc(e.target.value)}
                placeholder="Bu forumda hangi konuların konuşulacağını kısaca özetleyin..."
                rows={3}
                maxLength={300}
                className="rounded-xl text-base sm:text-sm"
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateForumOpen(false)}
                disabled={creatingForum}
              >
                Vazgeç
              </Button>
              <Button type="submit" disabled={creatingForum || newForumName.trim().length < 2}>
                {creatingForum ? 'Oluşturuluyor...' : 'Forum Oluştur'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function ForumPage() {
  return (
    <Suspense
      fallback={
        <div className="container mx-auto max-w-6xl px-4 py-8">
          <ForumSkeletonList />
        </div>
      }
    >
      <ForumPageContent />
    </Suspense>
  );
}
