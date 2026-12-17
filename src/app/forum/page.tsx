'use client';

import { Suspense, useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Bookmark,
  FolderPlus,
  Heart,
  Image as ImageIcon,
  Lock,
  MessageSquare,
  MessagesSquare,
  Paperclip,
  Pin,
  Plus,
  Search,
  Sparkles,
  UserRound,
} from 'lucide-react';
import { toast } from 'sonner';
import { createClient } from '@/utils/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  formatRelativeTime,
  slugifyForumName,
  type Forum,
  type ForumAuthorProfile,
  type ForumThread,
} from '@/lib/forum';

type ViewMode = 'all' | 'saved';
type SortOption = 'newest' | 'most_liked' | 'most_replied';

function ForumPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabase = useMemo(() => createClient(), []);

  const initialForumParam = searchParams.get('forum') || 'all';
  const initialTabParam: ViewMode = searchParams.get('tab') === 'saved' ? 'saved' : 'all';

  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [forums, setForums] = useState<Forum[]>([]);
  const [threads, setThreads] = useState<ForumThread[]>([]);
  const [loading, setLoading] = useState(true);

  const [viewMode, setViewMode] = useState<ViewMode>(initialTabParam);
  const [selectedForumId, setSelectedForumId] = useState<string>(initialForumParam);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('newest');

  // Yeni Forum Oluştur Modal state
  const [createForumOpen, setCreateForumOpen] = useState(false);
  const [newForumName, setNewForumName] = useState('');
  const [newForumDesc, setNewForumDesc] = useState('');
  const [creatingForum, setCreatingForum] = useState(false);

  useEffect(() => {
    const paramForum = searchParams.get('forum');
    if (paramForum) {
      setSelectedForumId(paramForum);
      setViewMode('all');
    }
  }, [searchParams]);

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

      // Yalnızca anonim olmayan yazarların profillerini tek sorguda getir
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

    if (viewMode === 'saved') {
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
      // Sabitlenmiş konular her zaman en üstte kalır
      if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1;

      if (sortBy === 'most_liked') {
        return (b.likes_count || 0) - (a.likes_count || 0);
      }
      if (sortBy === 'most_replied') {
        return (b.replies_count || 0) - (a.replies_count || 0);
      }
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [threads, viewMode, selectedForumId, searchQuery, sortBy]);

  const handleOpenCreateForum = () => {
    if (!currentUserId) {
      toast.info('Yeni forum oluşturmak için giriş yapmalısınız.');
      router.push('/login');
      return;
    }
    setCreateForumOpen(true);
  };

  const handleSelectSavedTab = () => {
    if (!currentUserId) {
      toast.info('Kaydedilen konularınızı görmek için giriş yapmalısınız.');
      router.push('/login');
      return;
    }
    setViewMode('saved');
    setSelectedForumId('all');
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

      // Aynı slug varsa benzersiz ek ile tekrar dene
      if (error && error.code === '23505') {
        payload.slug = `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`;
        const retry = await supabase.from('forums').insert(payload).select().single();
        data = retry.data;
        error = retry.error;
      }

      // Mevcut veritabanında opsiyonel sütunlar (slug / created_by) farklıysa esnek fallback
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
      setViewMode('all');
      setNewForumName('');
      setNewForumDesc('');
      setCreateForumOpen(false);
      toast.success(`"${created.name}" forumu oluşturuldu!`);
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
    setThreads((prev) =>
      prev.map((t) => (t.id === thread.id ? { ...t, is_bookmarked: !wasBookmarked } : t))
    );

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
      return;
    }

    toast.success(wasBookmarked ? 'Kaydedilenlerden kaldırıldı.' : 'Konu kaydedildi.');
  };

  return (
    <div className="container mx-auto max-w-6xl px-4 py-6 sm:py-8">
      {/* Üst Başlık ve Hızlı Aksiyonlar */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 rounded-full border bg-muted/40 px-3 py-1 text-xs font-medium text-muted-foreground">
            <MessagesSquare className="h-3.5 w-3.5 text-primary" />
            Unirny Topluluk Forumu
          </div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Forum</h1>
          <p className="text-sm text-muted-foreground">
            Dersler, kampüs hayatı, projeler ve merak ettiklerin hakkında tartışma başlat.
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

      {/* Mobil Yatay Forum & Kaydedilenler Şeridi */}
      <div className="mb-4 flex items-center gap-2 overflow-x-auto pb-2 lg:hidden">
        <Button
          type="button"
          size="sm"
          variant={viewMode === 'all' && selectedForumId === 'all' ? 'default' : 'outline'}
          onClick={() => {
            setViewMode('all');
            setSelectedForumId('all');
          }}
          className="shrink-0"
        >
          Tüm Konular ({threads.length})
        </Button>
        <Button
          type="button"
          size="sm"
          variant={viewMode === 'saved' ? 'default' : 'outline'}
          onClick={handleSelectSavedTab}
          className="shrink-0 gap-1.5"
        >
          <Bookmark className="h-3.5 w-3.5" />
          Kaydedilenler{currentUserId ? ` (${savedCount})` : ''}
        </Button>
        {forums.map((forum) => (
          <Button
            key={forum.id}
            type="button"
            size="sm"
            variant={viewMode === 'all' && selectedForumId === forum.id ? 'default' : 'outline'}
            onClick={() => {
              setViewMode('all');
              setSelectedForumId(forum.id);
            }}
            className="shrink-0"
          >
            {forum.name} ({threadCountByForum.get(forum.id) || 0})
          </Button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Sol Kenar Çubuğu (Masaüstü): Forumlar & Kaydedilenler */}
        <aside className="hidden lg:col-span-4 lg:block xl:col-span-3">
          <div className="sticky top-20 space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Gezin</CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 pt-0">
                <button
                  type="button"
                  onClick={() => {
                    setViewMode('all');
                    setSelectedForumId('all');
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    viewMode === 'all' && selectedForumId === 'all'
                      ? 'bg-primary text-primary-foreground'
                      : 'text-foreground hover:bg-muted'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <Sparkles className="h-4 w-4 shrink-0" />
                    Tüm Konular
                  </span>
                  <span className="text-xs opacity-80">{threads.length}</span>
                </button>

                <button
                  type="button"
                  onClick={handleSelectSavedTab}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    viewMode === 'saved'
                      ? 'bg-primary text-primary-foreground'
                      : 'text-foreground hover:bg-muted'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <Bookmark className="h-4 w-4 shrink-0" />
                    Kaydedilenler
                  </span>
                  {currentUserId && <span className="text-xs opacity-80">{savedCount}</span>}
                </button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-3">
                <div>
                  <CardTitle className="text-base">Forumlar</CardTitle>
                  <CardDescription className="text-xs">
                    {forums.length} konuşma alanı
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  onClick={handleOpenCreateForum}
                  title="Yeni Forum Oluştur"
                  aria-label="Yeni Forum Oluştur"
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </CardHeader>
              <CardContent className="space-y-1 pt-0 max-h-[55vh] overflow-y-auto">
                {forums.length === 0 && !loading ? (
                  <p className="py-4 text-center text-xs text-muted-foreground">
                    Henüz forum oluşturulmamış. İlk konuşma alanını sen aç!
                  </p>
                ) : (
                  forums.map((forum) => {
                    const isSelected = viewMode === 'all' && selectedForumId === forum.id;
                    return (
                      <button
                        key={forum.id}
                        type="button"
                        onClick={() => {
                          setViewMode('all');
                          setSelectedForumId(forum.id);
                        }}
                        className={`flex w-full flex-col rounded-lg px-3 py-2 text-left transition-colors ${
                          isSelected
                            ? 'bg-primary text-primary-foreground'
                            : 'text-foreground hover:bg-muted'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="truncate text-sm font-medium">{forum.name}</span>
                          <span className="shrink-0 text-xs opacity-80">
                            {threadCountByForum.get(forum.id) || 0}
                          </span>
                        </div>
                        {forum.description && (
                          <p
                            className={`mt-0.5 line-clamp-1 text-xs ${
                              isSelected ? 'text-primary-foreground/80' : 'text-muted-foreground'
                            }`}
                          >
                            {forum.description}
                          </p>
                        )}
                      </button>
                    );
                  })
                )}
              </CardContent>
            </Card>
          </div>
        </aside>

        {/* Sağ Ana Alan: Arama, Sıralama ve Konular */}
        <main className="space-y-4 lg:col-span-8 xl:col-span-9">
          {/* Aktif Forum Bilgi Bandı */}
          {viewMode === 'saved' ? (
            <Card className="border-primary/20 bg-primary/5">
              <CardContent className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="flex items-center gap-2 font-semibold">
                    <Bookmark className="h-4 w-4 text-primary" />
                    Kaydedilen Konularım
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Daha sonra tekrar okumak için işaretlediğin forum konuları.
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setViewMode('all')}
                >
                  Tüm Konulara Dön
                </Button>
              </CardContent>
            </Card>
          ) : activeForum ? (
            <Card className="border-primary/20 bg-primary/5">
              <CardContent className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <h2 className="font-semibold break-words">{activeForum.name}</h2>
                  {activeForum.description && (
                    <p className="mt-0.5 text-xs text-muted-foreground break-words">
                      {activeForum.description}
                    </p>
                  )}
                </div>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleNewThreadClick}
                  className="shrink-0 gap-1.5"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Bu Forumda Konu Aç
                </Button>
              </CardContent>
            </Card>
          ) : null}

          {/* Arama & Sıralama Çubuğu */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Konu başlığı, içerik veya forum ara..."
                className="pl-9 text-base sm:text-sm"
              />
            </div>

            <Select value={sortBy} onValueChange={(v) => setSortBy((v as SortOption) || 'newest')}>
              <SelectTrigger className="w-full sm:w-44">
                <SelectValue>
                  {sortBy === 'newest'
                    ? 'En Yeni'
                    : sortBy === 'most_liked'
                      ? 'En Çok Beğenilen'
                      : 'En Çok Yanıtlanan'}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="newest">En Yeni</SelectItem>
                <SelectItem value="most_liked">En Çok Beğenilen</SelectItem>
                <SelectItem value="most_replied">En Çok Yanıtlanan</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Konu Listesi */}
          {loading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-36 animate-pulse rounded-xl border bg-muted/30" />
              ))}
            </div>
          ) : filteredThreads.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="flex flex-col items-center justify-center py-14 text-center">
                <MessagesSquare className="mb-3 h-11 w-11 text-muted-foreground/40" />
                <h3 className="text-base font-semibold">
                  {viewMode === 'saved'
                    ? 'Henüz kaydettiğin bir konu yok'
                    : 'Gösterilecek konu bulunamadı'}
                </h3>
                <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                  {viewMode === 'saved'
                    ? 'Beğendiğin veya takip etmek istediğin konuların sağ altındaki Kaydet butonuna tıklayabilirsin.'
                    : 'Arama filtreni değiştirebilir veya bu alanda ilk tartışmayı sen başlatabilirsin.'}
                </p>
                {viewMode === 'all' && (
                  <Button type="button" onClick={handleNewThreadClick} className="mt-4 gap-2">
                    <Plus className="h-4 w-4" />
                    İlk Konuyu Aç
                  </Button>
                )}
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
                    <Card className="transition-all hover:border-primary/40 hover:shadow-sm">
                      <CardContent className="p-4 sm:p-5">
                        {/* Üst Rozetler ve Yazar Satırı */}
                        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            {thread.is_anonymous ? (
                              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                                <UserRound className="h-4 w-4" />
                              </div>
                            ) : (
                              <Avatar className="h-7 w-7 shrink-0">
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
                              <span className="font-medium text-foreground truncate">
                                {authorName}
                              </span>
                              {!thread.is_anonymous && thread.author?.university && (
                                <span className="hidden text-muted-foreground sm:inline truncate max-w-[180px]">
                                  · {thread.author.university}
                                </span>
                              )}
                              <span className="text-muted-foreground">
                                · {formatRelativeTime(thread.created_at)}
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            {thread.is_pinned && (
                              <Badge variant="secondary" className="gap-1 bg-amber-500/15 text-amber-700 dark:text-amber-400">
                                <Pin className="h-3 w-3" />
                                Sabit
                              </Badge>
                            )}
                            {thread.is_locked && (
                              <Badge variant="outline" className="gap-1 text-muted-foreground">
                                <Lock className="h-3 w-3" />
                                Kilitli
                              </Badge>
                            )}
                            {thread.forum && (
                              <Badge variant="outline" className="max-w-[160px] truncate">
                                {thread.forum.name}
                              </Badge>
                            )}
                          </div>
                        </div>

                        {/* Başlık & Özet */}
                        <div className="flex items-start justify-between gap-4">
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <h3 className="text-base font-semibold leading-snug text-foreground group-hover:text-primary transition-colors break-words sm:text-lg">
                              {thread.title}
                            </h3>
                            <p className="line-clamp-2 text-sm text-muted-foreground whitespace-pre-wrap break-words">
                              {thread.content}
                            </p>
                          </div>

                          {thread.image_url && (
                            <div className="hidden h-20 w-24 shrink-0 overflow-hidden rounded-lg border bg-muted/30 sm:block">
                              <img
                                src={thread.image_url}
                                alt=""
                                className="h-full w-full object-cover"
                                loading="lazy"
                              />
                            </div>
                          )}
                        </div>

                        {/* Alt Aksiyon ve Ek Göstergeleri */}
                        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs text-muted-foreground">
                          <div className="flex items-center gap-1 sm:gap-2">
                            <button
                              type="button"
                              onClick={(e) => handleToggleLike(thread, e)}
                              className={`inline-flex min-h-8 items-center gap-1.5 rounded-md px-2 py-1 transition-colors hover:bg-muted ${
                                thread.is_liked ? 'text-rose-600 dark:text-rose-400 font-medium' : ''
                              }`}
                            >
                              <Heart
                                className={`h-4 w-4 ${thread.is_liked ? 'fill-current' : ''}`}
                              />
                              <span>{thread.likes_count || 0}</span>
                            </button>

                            <span className="inline-flex min-h-8 items-center gap-1.5 rounded-md px-2 py-1">
                              <MessageSquare className="h-4 w-4" />
                              <span>{thread.replies_count || 0} yanıt</span>
                            </span>

                            {thread.image_url && (
                              <span className="inline-flex items-center gap-1 rounded-md bg-muted/60 px-2 py-1 text-[11px] sm:hidden">
                                <ImageIcon className="h-3.5 w-3.5" />
                                Görsel
                              </span>
                            )}

                            {thread.file_url && (
                              <span className="inline-flex items-center gap-1 rounded-md bg-muted/60 px-2 py-1 text-[11px]">
                                <Paperclip className="h-3.5 w-3.5" />
                                Dosya Eki
                              </span>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={(e) => handleToggleBookmark(thread, e)}
                            className={`inline-flex min-h-8 items-center gap-1.5 rounded-md px-2.5 py-1 transition-colors hover:bg-muted ${
                              thread.is_bookmarked ? 'text-primary font-medium' : ''
                            }`}
                            aria-label={thread.is_bookmarked ? 'Kaydı kaldır' : 'Kaydet'}
                          >
                            <Bookmark
                              className={`h-4 w-4 ${thread.is_bookmarked ? 'fill-current' : ''}`}
                            />
                            <span>{thread.is_bookmarked ? 'Kaydedildi' : 'Kaydet'}</span>
                          </button>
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
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Yeni Forum Oluştur</DialogTitle>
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
                className="text-base sm:text-sm"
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
                className="text-base sm:text-sm"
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
                {creatingForum ? 'Oluşturuluyor...' : 'Forumu Oluştur'}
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
        <div className="container mx-auto max-w-6xl px-4 py-12 text-center text-sm text-muted-foreground">
          Forum yükleniyor...
        </div>
      }
    >
      <ForumPageContent />
    </Suspense>
  );
}
