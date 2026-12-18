'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Award,
  BookOpen,
  Flag,
  GraduationCap,
  Lock,
  MapPin,
  MessageCircle,
  MessagesSquare,
  Settings,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { createClient } from '@/utils/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { GroupedCard, GroupedRow } from '@/components/ui/grouped-list';
import { ReportModal } from '@/components/common/ReportModal';
import { VerifiedBadge } from '@/components/common/VerifiedBadge';
import { getInitials } from '@/lib/avatar';
import { triggerHaptic } from '@/lib/confetti';
import {
  formatFullDateTime,
  formatRelativeTime,
  type Forum,
  type ForumThread,
} from '@/lib/forum';
import type { PublicUserProfile } from '@/lib/social';

function UserProfileSkeleton() {
  return (
    <div className="container mx-auto max-w-4xl px-4 py-6 sm:py-8 space-y-6">
      <div className="h-5 w-28 animate-pulse rounded-md bg-muted" />
      <div className="rounded-2xl border border-black/5 dark:border-white/8 bg-card p-6 space-y-5">
        <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
          <div className="h-28 w-28 animate-pulse rounded-full bg-muted shrink-0" />
          <div className="flex-1 space-y-3 w-full">
            <div className="h-7 w-48 animate-pulse rounded-lg bg-muted mx-auto sm:mx-0" />
            <div className="h-4 w-64 animate-pulse rounded bg-muted/70 mx-auto sm:mx-0" />
            <div className="flex gap-3 justify-center sm:justify-start pt-1">
              <div className="h-12 w-24 animate-pulse rounded-xl bg-muted/60" />
              <div className="h-12 w-24 animate-pulse rounded-xl bg-muted/60" />
            </div>
          </div>
        </div>
      </div>
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-20 animate-pulse rounded-2xl border bg-muted/30" />
        ))}
      </div>
    </div>
  );
}

export default function UserProfilePage() {
  const params = useParams();
  const targetUserId = typeof params?.id === 'string' ? params.id : '';
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [profile, setProfile] = useState<PublicUserProfile | null>(null);
  const [followersCount, setFollowersCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  const [isFollowing, setIsFollowing] = useState(false);
  const [followsMe, setFollowsMe] = useState(false);
  const [togglingFollow, setTogglingFollow] = useState(false);
  const [threads, setThreads] = useState<ForumThread[]>([]);
  const [reportOpen, setReportOpen] = useState(false);

  const fetchUserData = useCallback(async () => {
    if (!targetUserId) return;
    setLoading(true);
    setNotFound(false);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const myId = session?.user?.id ?? null;
      setCurrentUserId(myId);

      const [
        profileRes,
        followersCountRes,
        followingCountRes,
        threadsRes,
        iFollowRes,
        theyFollowRes,
      ] = await Promise.all([
        supabase
          .from('profiles')
          .select(
            'id, name, avatar_url, avatar, university, faculty, major, class_level, city, karma_score, interests, platform_role, is_verified, created_at'
          )
          .eq('id', targetUserId)
          .maybeSingle(),
        supabase
          .from('follows')
          .select('follower_id', { count: 'exact', head: true })
          .eq('following_id', targetUserId),
        supabase
          .from('follows')
          .select('following_id', { count: 'exact', head: true })
          .eq('follower_id', targetUserId),
        supabase
          .from('forum_threads')
          .select(
            'id, forum_id, author_id, title, content, media_url, file_url, file_name, is_anonymous, is_pinned, is_locked, created_at'
          )
          .eq('author_id', targetUserId)
          .eq('is_anonymous', false)
          .order('created_at', { ascending: false })
          .limit(12),
        myId && myId !== targetUserId
          ? supabase
              .from('follows')
              .select('follower_id')
              .eq('follower_id', myId)
              .eq('following_id', targetUserId)
              .maybeSingle()
          : Promise.resolve({ data: null, error: null }),
        myId && myId !== targetUserId
          ? supabase
              .from('follows')
              .select('follower_id')
              .eq('follower_id', targetUserId)
              .eq('following_id', myId)
              .maybeSingle()
          : Promise.resolve({ data: null, error: null }),
      ]);

      if (profileRes.error || !profileRes.data) {
        setNotFound(true);
        setProfile(null);
        return;
      }

      const rawThreads = (threadsRes.data || []) as ForumThread[];
      const forumIds = Array.from(new Set(rawThreads.map((t) => t.forum_id).filter(Boolean)));
      const forumMap = new Map<string, Forum>();

      if (forumIds.length > 0) {
        const { data: forumsData } = await supabase
          .from('forums')
          .select('id, slug, name, description, creator_id, created_at')
          .in('id', forumIds);
        for (const f of (forumsData || []) as Forum[]) {
          forumMap.set(f.id, f);
        }
      }

      setProfile(profileRes.data as PublicUserProfile);
      setFollowersCount(followersCountRes.count ?? 0);
      setFollowingCount(followingCountRes.count ?? 0);
      setIsFollowing(Boolean(iFollowRes.data));
      setFollowsMe(Boolean(theyFollowRes.data));
      setThreads(
        rawThreads.map((t) => ({
          ...t,
          forum: forumMap.get(t.forum_id) ?? null,
        }))
      );
    } catch (err) {
      console.error('User profile load error:', err);
      toast.error('Kullanıcı profili yüklenirken bir hata oluştu.');
    } finally {
      setLoading(false);
    }
  }, [supabase, targetUserId]);

  useEffect(() => {
    void fetchUserData();
  }, [fetchUserData]);

  const isOwnProfile = Boolean(currentUserId && profile && currentUserId === profile.id);
  const isMutualFollow = isFollowing && followsMe;

  const handleToggleFollow = async () => {
    if (!profile) return;
    if (!currentUserId) {
      toast.info('Takip etmek için giriş yapmalısınız.');
      router.push('/login');
      return;
    }
    if (isOwnProfile || togglingFollow) return;

    const wasFollowing = isFollowing;
    const prevCount = followersCount;
    const displayName = profile.name || 'Kullanıcı';

    // Optimistic UI
    setTogglingFollow(true);
    setIsFollowing(!wasFollowing);
    setFollowersCount(Math.max(0, prevCount + (wasFollowing ? -1 : 1)));
    triggerHaptic(10);

    try {
      const { error } = wasFollowing
        ? await supabase
            .from('follows')
            .delete()
            .eq('follower_id', currentUserId)
            .eq('following_id', profile.id)
        : await supabase.from('follows').insert({
            follower_id: currentUserId,
            following_id: profile.id,
          });

      if (error) {
        setIsFollowing(wasFollowing);
        setFollowersCount(prevCount);
        toast.error('İşlem tamamlanamadı: ' + error.message);
        return;
      }

      toast.success(
        wasFollowing
          ? `${displayName} takipten çıkarıldı`
          : followsMe
            ? `${displayName} ile karşılıklı takipleşiyorsunuz! Artık mesajlaşabilirsiniz.`
            : `${displayName} takip edildi`
      );
    } finally {
      setTogglingFollow(false);
    }
  };

  const handleMessageClick = () => {
    if (!profile) return;
    if (!currentUserId) {
      toast.info('Mesaj göndermek için giriş yapmalısınız.');
      router.push('/login');
      return;
    }
    if (!isMutualFollow) {
      toast.info('Mesaj atmak için karşılıklı takipleşmelisiniz.');
      return;
    }
    router.push(`/messages?user=${encodeURIComponent(profile.id)}`);
  };

  const handleReportClick = () => {
    if (!currentUserId) {
      toast.info('Şikayet bildirmek için giriş yapmalısınız.');
      router.push('/login');
      return;
    }
    setReportOpen(true);
  };

  if (loading) {
    return <UserProfileSkeleton />;
  }

  if (notFound || !profile) {
    return (
      <div className="container mx-auto max-w-xl px-4 py-16 text-center">
        <Card className="border-dashed border-black/10 dark:border-white/10">
          <CardContent className="py-12 space-y-3">
            <h1 className="text-xl font-semibold tracking-tight">Kullanıcı Bulunamadı</h1>
            <p className="text-sm text-muted-foreground">
              Aradığınız profil mevcut değil veya kaldırılmış olabilir.
            </p>
            <Button render={<Link href="/forum" />} className="mt-2">
              Foruma Dön
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const displayName = profile.name || 'Unirny Üyesi';
  const avatarSrc = profile.avatar_url || profile.avatar || null;
  const academicSubtitle = [profile.university, profile.major || profile.faculty]
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="container mx-auto max-w-4xl px-4 py-6 sm:py-8 space-y-6">
      <div>
        <button
          type="button"
          onClick={() => router.back()}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-2 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Geri Dön
        </button>
      </div>

      {/* Profil Başlık Kartı */}
      <Card className="overflow-hidden">
        <div className="h-24 bg-gradient-to-r from-primary/20 via-primary/10 to-muted/40" />
        <CardContent className="-mt-12 px-5 pb-6 sm:px-6">
          <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-end">
            <Avatar className="h-24 w-24 shrink-0 border-4 border-card bg-background shadow-md sm:h-28 sm:w-28">
              {avatarSrc && (
                <AvatarImage src={avatarSrc} alt={displayName} className="object-cover" />
              )}
              <AvatarFallback className="bg-primary/12 text-2xl font-bold tracking-tight text-primary sm:text-3xl">
                {getInitials(displayName)}
              </AvatarFallback>
            </Avatar>

            <div className="flex-1 text-center sm:text-left min-w-0 space-y-1">
              <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                <h1 className="inline-flex items-center gap-1.5 text-2xl font-bold tracking-tight break-words">
                  <span>{displayName}</span>
                  <VerifiedBadge
                    isVerified={profile.is_verified}
                    platformRole={profile.platform_role}
                    size="md"
                  />
                </h1>
                {!isOwnProfile && isMutualFollow && (
                  <Badge
                    variant="secondary"
                    className="gap-1 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-400"
                  >
                    <Users className="h-3 w-3" />
                    Karşılıklı Takip
                  </Badge>
                )}
                {!isOwnProfile && !isFollowing && followsMe && (
                  <Badge variant="outline" className="rounded-full text-xs">
                    Seni takip ediyor
                  </Badge>
                )}
              </div>

              {academicSubtitle && (
                <p className="flex items-center justify-center gap-1.5 text-sm text-muted-foreground sm:justify-start">
                  <GraduationCap className="h-4 w-4 shrink-0" />
                  <span className="break-words">{academicSubtitle}</span>
                </p>
              )}
            </div>

            {/* Aksiyon Butonları */}
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center shrink-0">
              {isOwnProfile ? (
                <Button
                  variant="outline"
                  render={<Link href="/profile" />}
                  className="min-h-11 sm:min-h-10 gap-2"
                >
                  <Settings className="h-4 w-4" />
                  Profilimi Yönet
                </Button>
              ) : (
                <>
                  <Button
                    type="button"
                    variant={isFollowing ? 'outline' : 'default'}
                    onClick={handleToggleFollow}
                    disabled={togglingFollow}
                    className="min-h-11 sm:min-h-10 gap-2"
                  >
                    {isFollowing ? (
                      <>
                        <UserCheck className="h-4 w-4" />
                        <span>Takipten Çık</span>
                      </>
                    ) : (
                      <>
                        <UserPlus className="h-4 w-4" />
                        <span>{followsMe ? 'Sen de Takip Et' : 'Takip Et'}</span>
                      </>
                    )}
                  </Button>

                  <Button
                    type="button"
                    variant={isMutualFollow ? 'secondary' : 'outline'}
                    onClick={handleMessageClick}
                    disabled={Boolean(currentUserId) && !isMutualFollow}
                    title={
                      isMutualFollow
                        ? 'Mesaj Gönder'
                        : 'Mesaj atmak için karşılıklı takipleşmelisiniz'
                    }
                    className="min-h-11 sm:min-h-10 gap-2"
                  >
                    {isMutualFollow || !currentUserId ? (
                      <MessageCircle className="h-4 w-4" />
                    ) : (
                      <Lock className="h-3.5 w-3.5" />
                    )}
                    <span>Mesaj Gönder</span>
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleReportClick}
                    className="min-h-11 sm:min-h-10 gap-1.5 text-muted-foreground hover:border-amber-500/40 hover:bg-amber-500/10 hover:text-amber-700 dark:hover:text-amber-400"
                  >
                    <Flag className="h-4 w-4" aria-hidden="true" />
                    <span>Şikayet Et</span>
                  </Button>
                </>
              )}
            </div>
          </div>

          {/* Karşılıklı takip bilgi ipucu */}
          {!isOwnProfile && currentUserId && !isMutualFollow && (
            <p className="mt-3 text-center text-xs text-muted-foreground sm:text-right">
              Mesaj atmak için karşılıklı takipleşmelisiniz.
            </p>
          )}

          {/* İstatistikler (Takipçi / Takip Edilen / Forum Konusu) */}
          <div className="mt-5 grid grid-cols-3 gap-2.5 sm:gap-3">
            <div className="rounded-2xl border border-black/5 dark:border-white/8 bg-muted/35 p-3 text-center">
              <p className="text-lg font-bold tracking-tight tabular-nums sm:text-xl">
                {followersCount}
              </p>
              <p className="text-xs text-muted-foreground">Takipçi</p>
            </div>
            <div className="rounded-2xl border border-black/5 dark:border-white/8 bg-muted/35 p-3 text-center">
              <p className="text-lg font-bold tracking-tight tabular-nums sm:text-xl">
                {followingCount}
              </p>
              <p className="text-xs text-muted-foreground">Takip Edilen</p>
            </div>
            <div className="rounded-2xl border border-black/5 dark:border-white/8 bg-muted/35 p-3 text-center">
              <p className="text-lg font-bold tracking-tight tabular-nums sm:text-xl">
                {threads.length}
              </p>
              <p className="text-xs text-muted-foreground">Forum Konusu</p>
            </div>
          </div>

          {/* Rozetler & İlgi Alanları */}
          {(profile.class_level || profile.city || (profile.karma_score ?? 0) > 0) && (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
              {profile.class_level && (
                <Badge variant="secondary" className="gap-1 rounded-full">
                  <BookOpen className="h-3 w-3" />
                  {profile.class_level}
                </Badge>
              )}
              {profile.city && (
                <Badge variant="outline" className="gap-1 rounded-full">
                  <MapPin className="h-3 w-3" />
                  {profile.city}
                </Badge>
              )}
              <Badge
                variant="outline"
                className="gap-1 rounded-full border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400 tabular-nums"
              >
                <Award className="h-3 w-3" />
                Karma: {profile.karma_score || 0}
              </Badge>
            </div>
          )}

          {profile.interests && profile.interests.length > 0 && (
            <div className="mt-3 flex flex-wrap justify-center gap-1.5 sm:justify-start">
              {profile.interests.map((interest, idx) => (
                <Badge
                  key={`${interest}-${idx}`}
                  variant="default"
                  className="rounded-full bg-primary/10 text-primary hover:bg-primary/15 border-0"
                >
                  {interest}
                </Badge>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Son Açtığı Forum Konuları */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Son Forum Konuları
          </h2>
          <span className="text-xs text-muted-foreground tabular-nums">
            {threads.length} konu
          </span>
        </div>

        {threads.length === 0 ? (
          <Card className="border-dashed border-black/10 dark:border-white/10">
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
                <MessagesSquare className="h-5 w-5" />
              </div>
              <p className="text-sm font-semibold tracking-tight">Henüz forum konusu yok</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {displayName} henüz herkese açık bir forum konusu açmamış.
              </p>
            </CardContent>
          </Card>
        ) : (
          <GroupedCard>
            {threads.map((thread) => (
              <GroupedRow
                key={thread.id}
                href={`/forum/${thread.id}`}
                icon={<MessagesSquare className="h-4 w-4" />}
                title={thread.title}
                description={
                  <span className="flex flex-wrap items-center gap-x-2">
                    {thread.forum?.name && (
                      <span className="font-medium text-foreground/80">{thread.forum.name}</span>
                    )}
                    <time
                      dateTime={thread.created_at}
                      title={formatFullDateTime(thread.created_at)}
                      className="tabular-nums"
                    >
                      {formatRelativeTime(thread.created_at)}
                    </time>
                  </span>
                }
              />
            ))}
          </GroupedCard>
        )}
      </section>

      <ReportModal
        open={reportOpen}
        onOpenChange={setReportOpen}
        targetType="user"
        targetId={profile.id}
        targetLabel={displayName}
      />
    </div>
  );
}
