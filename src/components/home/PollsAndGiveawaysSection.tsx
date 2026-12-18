'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  BarChart2,
  Calendar,
  Check,
  CheckCircle2,
  Gift,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';

import { createClient } from '@/utils/supabase/client';
import {
  getGiveawayWinnerCount,
  getGiveawayWinnerIds,
  isPollExpired,
  parsePollOptions,
  type PollEntry,
  type PollGiveaway,
  type PollUserProfile,
} from '@/lib/polls';
import { getInitials } from '@/lib/avatar';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';

type PollsAndGiveawaysSectionProps = {
  initialItems: PollGiveaway[];
  initialEntries: PollEntry[];
  winnerProfiles: Record<string, PollUserProfile>;
  currentUserId: string | null;
};

export function PollsAndGiveawaysSection({
  initialItems,
  initialEntries,
  winnerProfiles,
  currentUserId,
}: PollsAndGiveawaysSectionProps) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [entries, setEntries] = useState<PollEntry[]>(initialEntries);
  const [pendingPollId, setPendingPollId] = useState<string | null>(null);

  if (!initialItems || initialItems.length === 0) {
    return null;
  }

  const handleVote = async (item: PollGiveaway, optionId: string) => {
    if (!currentUserId) {
      toast.info('Oy vermek için lütfen giriş yapın.');
      router.push('/login');
      return;
    }

    if (isPollExpired(item.ends_at)) {
      toast.error('Bu oylamanın süresi sona ermiştir.');
      return;
    }

    const existing = entries.find(
      (e) => e.poll_id === item.id && e.user_id === currentUserId
    );
    if (existing) {
      toast.info('Bu oylamada zaten oy kullandınız.');
      return;
    }

    if (pendingPollId === item.id) return;

    const previousEntries = entries;
    const optimisticEntry: PollEntry = {
      id: `temp-${Date.now()}`,
      poll_id: item.id,
      user_id: currentUserId,
      selected_option: optionId,
      created_at: new Date().toISOString(),
    };

    // Optimistic UI: oyu anında yansıt, ilerleme çubuklarını aç
    setPendingPollId(item.id);
    setEntries((prev) => [...prev, optimisticEntry]);

    try {
      const { data: inserted, error } = await supabase
        .from('poll_entries')
        .insert({
          poll_id: item.id,
          user_id: currentUserId,
          selected_option: optionId,
        })
        .select()
        .single();

      if (error) {
        setEntries(previousEntries);
        if (error.code === '23505') {
          toast.info('Bu oylamada zaten oy kullandınız.');
        } else {
          toast.error('Oyunuz kaydedilemedi: ' + error.message);
        }
        return;
      }

      if (inserted) {
        setEntries((prev) =>
          prev.map((e) => (e.id === optimisticEntry.id ? (inserted as PollEntry) : e))
        );
      }
      toast.success('Oyunuz kaydedildi!');
    } catch (err: any) {
      setEntries(previousEntries);
      toast.error('Bir hata oluştu: ' + (err?.message || 'Lütfen tekrar deneyin.'));
    } finally {
      setPendingPollId(null);
    }
  };

  const handleJoinGiveaway = async (item: PollGiveaway) => {
    if (!currentUserId) {
      toast.info('Çekilişe katılmak için lütfen giriş yapın.');
      router.push('/login');
      return;
    }

    if (isPollExpired(item.ends_at) || getGiveawayWinnerIds(item).length > 0) {
      toast.error('Bu çekiliş tamamlanmıştır.');
      return;
    }

    const existing = entries.find(
      (e) => e.poll_id === item.id && e.user_id === currentUserId
    );
    if (existing) {
      toast.info('Bu çekilişe zaten katıldınız.');
      return;
    }

    if (pendingPollId === item.id) return;

    const previousEntries = entries;
    const optimisticEntry: PollEntry = {
      id: `temp-${Date.now()}`,
      poll_id: item.id,
      user_id: currentUserId,
      selected_option: null,
      created_at: new Date().toISOString(),
    };

    // Optimistic UI: katılımcı sayısını +1 artır ve butonu "Katıldın ✓" durumuna geçir
    setPendingPollId(item.id);
    setEntries((prev) => [...prev, optimisticEntry]);

    try {
      const { data: inserted, error } = await supabase
        .from('poll_entries')
        .insert({
          poll_id: item.id,
          user_id: currentUserId,
          selected_option: null,
        })
        .select()
        .single();

      if (error) {
        setEntries(previousEntries);
        if (error.code === '23505') {
          toast.info('Bu çekilişe zaten katıldınız.');
        } else {
          toast.error('Katılım kaydedilemedi: ' + error.message);
        }
        return;
      }

      if (inserted) {
        setEntries((prev) =>
          prev.map((e) => (e.id === optimisticEntry.id ? (inserted as PollEntry) : e))
        );
      }
      toast.success('Çekilişe başarıyla katıldınız! Bol şans!');
    } catch (err: any) {
      setEntries(previousEntries);
      toast.error('Bir hata oluştu: ' + (err?.message || 'Lütfen tekrar deneyin.'));
    } finally {
      setPendingPollId(null);
    }
  };

  return (
    <section className="space-y-6 pt-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary">
            <Sparkles className="w-3.5 h-3.5" />
            Topluluk Etkileşimi
          </div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
            Oylamalar &amp; Çekilişler
          </h2>
        </div>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Fikrini belirt, oylamalara katıl ve kampüs çekilişlerinde şansını dene.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {initialItems.map((item) => {
          const itemEntries = entries.filter((e) => e.poll_id === item.id);
          const totalCount = itemEntries.length;
          const myEntry = currentUserId
            ? itemEntries.find((e) => e.user_id === currentUserId) || null
            : null;
          const expired = isPollExpired(item.ends_at);
          const parsedOptions = parsePollOptions(item.options);
          const showPollResults = Boolean(myEntry || expired);
          const winnerIds = getGiveawayWinnerIds(item);
          const targetWinnerCount = getGiveawayWinnerCount(item);
          const isGiveawayClosed = expired || winnerIds.length > 0;

          return (
            <Card
              key={item.id}
              className="flex flex-col justify-between overflow-hidden hover:border-primary/40 transition-colors"
            >
              <CardHeader className="space-y-2.5 pb-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {item.type === 'poll' ? (
                      <Badge className="bg-primary/15 text-primary border border-primary/20">
                        <BarChart2 className="w-3 h-3 mr-1" />
                        Oylama
                      </Badge>
                    ) : (
                      <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                        <Gift className="w-3 h-3 mr-1" />
                        Çekiliş
                      </Badge>
                    )}
                    {item.type === 'giveaway' && winnerIds.length === 0 && (
                      <Badge
                        variant="outline"
                        className="rounded-full border-amber-500/30 bg-amber-500/5 text-amber-700 dark:text-amber-300 tabular-nums"
                      >
                        <Trophy className="w-3 h-3 mr-1" />
                        {targetWinnerCount} kazanan seçilecek
                      </Badge>
                    )}
                    {expired && <Badge variant="secondary">Sona Erdi</Badge>}
                  </div>

                  <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
                    <Users className="w-3.5 h-3.5" />
                    {totalCount} {item.type === 'poll' ? 'Oy' : 'Katılımcı'}
                  </span>
                </div>

                <div>
                  <CardTitle className="text-lg sm:text-xl leading-snug break-words">
                    {item.title}
                  </CardTitle>
                  {item.description && (
                    <CardDescription className="mt-1.5 text-sm leading-relaxed break-words">
                      {item.description}
                    </CardDescription>
                  )}
                </div>

                {item.ends_at && (
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground pt-0.5">
                    <Calendar className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      Son katılım:{' '}
                      {new Date(item.ends_at).toLocaleString('tr-TR', {
                        day: 'numeric',
                        month: 'long',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                )}
              </CardHeader>

              <CardContent className="flex-1 flex flex-col justify-end space-y-3 pt-1">
                {item.type === 'poll' ? (
                  <div className="space-y-2.5">
                    {parsedOptions.map((opt) => {
                      const optVotes = itemEntries.filter(
                        (e) => e.selected_option === opt.id || e.selected_option === opt.label
                      ).length;
                      const percentage =
                        totalCount > 0 ? Math.round((optVotes / totalCount) * 100) : 0;
                      const isMyChoice = Boolean(
                        myEntry &&
                          (myEntry.selected_option === opt.id ||
                            myEntry.selected_option === opt.label)
                      );

                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={Boolean(myEntry) || expired || pendingPollId === item.id}
                          onClick={() => handleVote(item, opt.id)}
                          className={`relative w-full min-h-[44px] overflow-hidden rounded-xl border px-3.5 py-2.5 text-left transition-all ${
                            isMyChoice
                              ? 'border-primary ring-1 ring-primary/30'
                              : myEntry || expired
                              ? 'border-border/70 cursor-default'
                              : 'border-border hover:border-primary/60 hover:bg-muted/30 cursor-pointer active:scale-[0.99]'
                          }`}
                        >
                          {/* Animasyonlu İlerleme Çubuğu */}
                          <div
                            className={`absolute inset-y-0 left-0 transition-all duration-500 ease-out ${
                              isMyChoice ? 'bg-primary/20' : 'bg-muted/70'
                            }`}
                            style={{ width: showPollResults ? `${percentage}%` : '0%' }}
                          />

                          <div className="relative z-10 flex items-center justify-between gap-3">
                            <span
                              className={`text-sm break-words flex items-center gap-2 ${
                                isMyChoice ? 'font-semibold text-primary' : 'font-medium text-foreground'
                              }`}
                            >
                              {isMyChoice && (
                                <CheckCircle2 className="w-4 h-4 shrink-0 text-primary" />
                              )}
                              <span>{opt.label}</span>
                            </span>

                            {showPollResults && (
                              <span
                                className={`text-xs font-bold shrink-0 tabular-nums ${
                                  isMyChoice ? 'text-primary' : 'text-muted-foreground'
                                }`}
                              >
                                %{percentage}
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}

                    <p className="text-xs text-muted-foreground text-right pt-0.5">
                      {showPollResults
                        ? `Toplam ${totalCount} oy kullanıldı`
                        : 'Sonuçları görmek için bir seçenek belirleyin'}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {/* Çoklu Kazanan Duyurusu */}
                    {winnerIds.length > 0 ? (
                      <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3.5 space-y-2.5">
                        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300">
                          <Trophy className="w-4 h-4 shrink-0" />
                          <span>
                            {winnerIds.length > 1
                              ? `Çekiliş Kazananları Açıklandı (${winnerIds.length})`
                              : 'Çekiliş Kazananı Açıklandı!'}
                          </span>
                        </div>

                        <div className="space-y-2">
                          {winnerIds.map((wid, wIdx) => {
                            const prof = winnerProfiles[wid];
                            const wName = prof?.name || 'Şanslı Katılımcı';
                            const wAvatar = prof?.avatar_url || prof?.avatar || null;
                            return (
                              <Link
                                key={wid}
                                href={`/users/${wid}`}
                                className="group flex items-center gap-2.5 rounded-xl border border-amber-500/20 bg-background/80 px-2.5 py-2 transition-colors hover:border-amber-500/50 hover:bg-background"
                              >
                                {winnerIds.length > 1 && (
                                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-500/20 text-[10px] font-bold tabular-nums text-amber-700 dark:text-amber-300">
                                    {wIdx + 1}
                                  </span>
                                )}
                                <Avatar className="h-8 w-8 shrink-0 ring-1 ring-amber-500/30 transition-transform group-hover:scale-105">
                                  {wAvatar && (
                                    <AvatarImage
                                      src={wAvatar}
                                      alt={wName}
                                      className="object-cover"
                                    />
                                  )}
                                  <AvatarFallback className="bg-amber-500/15 text-xs font-bold text-amber-700 dark:text-amber-300">
                                    {getInitials(wName)}
                                  </AvatarFallback>
                                </Avatar>
                                <span className="truncate text-sm font-semibold tracking-tight text-foreground group-hover:text-primary transition-colors">
                                  {wName}
                                </span>
                              </Link>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 rounded-xl border border-black/5 dark:border-white/8 bg-muted/35 px-3 py-2 text-xs text-muted-foreground">
                        <Trophy className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                        <span className="tabular-nums">
                          Bu çekilişte <strong className="text-foreground">{targetWinnerCount} kazanan seçilecek</strong>.
                        </span>
                      </div>
                    )}

                    {/* Katılım Butonu */}
                    {myEntry ? (
                      <Button
                        type="button"
                        disabled
                        className="w-full min-h-[44px] bg-emerald-600 text-white opacity-95 disabled:opacity-95 font-semibold"
                      >
                        <Check className="w-4 h-4 mr-1.5" />
                        Katıldın ✓
                      </Button>
                    ) : isGiveawayClosed ? (
                      <Button
                        type="button"
                        variant="secondary"
                        disabled
                        className="w-full min-h-[44px]"
                      >
                        Çekiliş Tamamlandı
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        disabled={pendingPollId === item.id}
                        onClick={() => handleJoinGiveaway(item)}
                        className="w-full min-h-[44px] font-semibold"
                      >
                        <Gift className="w-4 h-4 mr-2" />
                        {item.button_text || 'Çekilişe Katıl'}
                      </Button>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
