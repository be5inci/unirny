'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart2,
  Calendar,
  Dices,
  Eye,
  EyeOff,
  FileDown,
  Gift,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';

import { createClient } from '@/utils/supabase/client';
import {
  escapeCsvCell,
  isPollExpired,
  parsePollOptions,
  type PollEntry,
  type PollGiveaway,
  type PollOption,
  type PollType,
  type PollUserProfile,
} from '@/lib/polls';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';

export function PollsGiveawaysTab() {
  const supabase = useMemo(() => createClient(), []);

  const [items, setItems] = useState<PollGiveaway[]>([]);
  const [entries, setEntries] = useState<PollEntry[]>([]);
  const [profilesMap, setProfilesMap] = useState<Record<string, PollUserProfile>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Create Form State
  const [type, setType] = useState<PollType>('poll');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [buttonText, setButtonText] = useState('Çekilişe Katıl');
  const [options, setOptions] = useState<string[]>(['', '']);
  const [isActive, setIsActive] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Per-item busy indicator
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadPolls = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [{ data: pollsData, error: pollsErr }, { data: entriesData, error: entriesErr }] =
        await Promise.all([
          supabase
            .from('polls_giveaways')
            .select('*')
            .order('created_at', { ascending: false }),
          supabase
            .from('poll_entries')
            .select('*')
            .order('created_at', { ascending: false }),
        ]);

      if (pollsErr) {
        setLoadError(pollsErr.message);
        setLoading(false);
        return;
      }

      const pollRows = (pollsData || []) as PollGiveaway[];
      const entryRows = (!entriesErr && entriesData ? entriesData : []) as PollEntry[];

      setItems(pollRows);
      setEntries(entryRows);

      const userIds = new Set<string>();
      pollRows.forEach((p) => {
        if (p.winner_user_id) userIds.add(p.winner_user_id);
      });
      entryRows.forEach((e) => {
        if (e.user_id) userIds.add(e.user_id);
      });

      if (userIds.size > 0) {
        const { data: profilesData } = await supabase
          .from('profiles')
          .select('id, name, email, university, major, avatar')
          .in('id', Array.from(userIds));

        const nextMap: Record<string, PollUserProfile> = {};
        (profilesData || []).forEach((prof: any) => {
          nextMap[prof.id] = prof;
        });
        setProfilesMap(nextMap);
      } else {
        setProfilesMap({});
      }
    } catch (err: any) {
      setLoadError(err?.message || 'Oylama ve çekiliş verileri yüklenemedi.');
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    loadPolls();
  }, [loadPolls]);

  const handleAddOption = () => {
    if (options.length >= 8) {
      toast.info('En fazla 8 seçenek ekleyebilirsiniz.');
      return;
    }
    setOptions((prev) => [...prev, '']);
  };

  const handleRemoveOption = (index: number) => {
    if (options.length <= 2) return;
    setOptions((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleOptionChange = (index: number, value: string) => {
    setOptions((prev) => prev.map((opt, idx) => (idx === index ? value : opt)));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error('Lütfen başlık girin.');
      return;
    }

    let formattedOptions: PollOption[] = [];
    if (type === 'poll') {
      const cleaned = options.map((o) => o.trim()).filter(Boolean);
      if (cleaned.length < 2) {
        toast.error('Oylama için en az 2 geçerli seçenek girmelisiniz.');
        return;
      }
      formattedOptions = cleaned.map((label, idx) => ({
        id: `opt-${idx + 1}`,
        label,
      }));
    }

    setIsSubmitting(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const payload = {
        type,
        title: title.trim(),
        description: description.trim() || null,
        options: type === 'poll' ? formattedOptions : [],
        button_text: type === 'giveaway' ? buttonText.trim() || 'Çekilişe Katıl' : null,
        ends_at: endsAt ? new Date(endsAt).toISOString() : null,
        is_active: isActive,
        created_by: user?.id || null,
      };

      const { data: inserted, error } = await supabase
        .from('polls_giveaways')
        .insert(payload)
        .select()
        .single();

      if (error || !inserted) {
        toast.error('Oluşturulamadı: ' + (error?.message || 'Bilinmeyen hata'));
        return;
      }

      setItems((prev) => [inserted as PollGiveaway, ...prev]);
      setTitle('');
      setDescription('');
      setEndsAt('');
      setButtonText('Çekilişe Katıl');
      setOptions(['', '']);
      setIsActive(true);
      toast.success(type === 'poll' ? 'Oylama oluşturuldu ve yayınlandı.' : 'Çekiliş oluşturuldu ve yayınlandı.');
    } catch (err: any) {
      toast.error('Hata oluştu: ' + (err?.message || 'Bilinmeyen hata'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleActive = async (item: PollGiveaway) => {
    const nextActive = !item.is_active;
    const prevItems = items;
    setBusyId(item.id);

    // Optimistic UI
    setItems((prev) =>
      prev.map((row) => (row.id === item.id ? { ...row, is_active: nextActive } : row))
    );

    try {
      const { error } = await supabase
        .from('polls_giveaways')
        .update({ is_active: nextActive })
        .eq('id', item.id);

      if (error) {
        setItems(prevItems);
        toast.error('Durum güncellenemedi: ' + error.message);
        return;
      }

      toast.success(nextActive ? 'Ana sayfada yayına alındı.' : 'Yayından gizlendi.');
    } catch (err: any) {
      setItems(prevItems);
      toast.error('Bir hata oluştu: ' + (err?.message || 'Bilinmeyen hata'));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (item: PollGiveaway) => {
    if (!window.confirm(`"${item.title}" kaydını ve tüm katılımlarını silmek istediğinize emin misiniz?`)) {
      return;
    }

    const prevItems = items;
    const prevEntries = entries;
    setBusyId(item.id);

    // Optimistic UI
    setItems((prev) => prev.filter((row) => row.id !== item.id));
    setEntries((prev) => prev.filter((entry) => entry.poll_id !== item.id));

    try {
      const { error } = await supabase
        .from('polls_giveaways')
        .delete()
        .eq('id', item.id);

      if (error) {
        setItems(prevItems);
        setEntries(prevEntries);
        toast.error('Silinemedi: ' + error.message);
        return;
      }

      toast.success('Kayıt silindi.');
    } catch (err: any) {
      setItems(prevItems);
      setEntries(prevEntries);
      toast.error('Silme sırasında hata oluştu: ' + (err?.message || 'Bilinmeyen hata'));
    } finally {
      setBusyId(null);
    }
  };

  const handlePickRandomWinner = async (item: PollGiveaway) => {
    const itemEntries = entries.filter((e) => e.poll_id === item.id);
    if (itemEntries.length === 0) {
      toast.error('Henüz katılımcı bulunmadığı için kazanan seçilemiyor.');
      return;
    }

    if (
      item.winner_user_id &&
      !window.confirm('Bu çekiliş için zaten bir kazanan belirlenmiş. Yeniden rastgele kazanan seçmek istiyor musunuz?')
    ) {
      return;
    }

    const randomEntry = itemEntries[Math.floor(Math.random() * itemEntries.length)];
    const winnerId = randomEntry.user_id;
    const prevItems = items;
    setBusyId(item.id);

    // Optimistic UI
    setItems((prev) =>
      prev.map((row) => (row.id === item.id ? { ...row, winner_user_id: winnerId } : row))
    );

    try {
      const { error } = await supabase
        .from('polls_giveaways')
        .update({ winner_user_id: winnerId })
        .eq('id', item.id);

      if (error) {
        setItems(prevItems);
        toast.error('Kazanan kaydedilemedi: ' + error.message);
        return;
      }

      let winnerProfile = profilesMap[winnerId];
      if (!winnerProfile) {
        const { data: prof } = await supabase
          .from('profiles')
          .select('id, name, email, university, major, avatar')
          .eq('id', winnerId)
          .maybeSingle();
        if (prof) {
          winnerProfile = prof;
          setProfilesMap((prev) => ({ ...prev, [winnerId]: prof }));
        }
      }

      const winnerLabel = winnerProfile?.name || winnerProfile?.email || winnerId;
      toast.success(`Kazanan belirlendi: ${winnerLabel}`);
    } catch (err: any) {
      setItems(prevItems);
      toast.error('Kazanan seçilirken hata oluştu: ' + (err?.message || 'Bilinmeyen hata'));
    } finally {
      setBusyId(null);
    }
  };

  const handleExportParticipantsCsv = (item: PollGiveaway) => {
    const itemEntries = entries.filter((e) => e.poll_id === item.id);
    if (itemEntries.length === 0) {
      toast.error('Dışa aktarılacak katılımcı bulunmuyor.');
      return;
    }

    const parsedOpts = parsePollOptions(item.options);
    const optionLabelMap = new Map(parsedOpts.map((o) => [o.id, o.label]));

    const headers = [
      'Sıra',
      'Ad Soyad',
      'E-posta',
      'Üniversite',
      'Bölüm',
      ...(item.type === 'poll' ? ['Seçilen Şık'] : []),
      'Katılım Zamanı',
      'Kazanan',
    ];

    const rows = itemEntries.map((entry, idx) => {
      const prof = profilesMap[entry.user_id];
      const optionLabel = entry.selected_option
        ? optionLabelMap.get(entry.selected_option) || entry.selected_option
        : '';
      return [
        idx + 1,
        prof?.name || 'İsimsiz',
        prof?.email || '',
        prof?.university || '',
        prof?.major || '',
        ...(item.type === 'poll' ? [optionLabel] : []),
        entry.created_at ? new Date(entry.created_at).toLocaleString('tr-TR') : '',
        item.winner_user_id === entry.user_id ? 'EVET' : '',
      ]
        .map(escapeCsvCell)
        .join(',');
    });

    const csv = ['\uFEFF' + headers.map(escapeCsvCell).join(','), ...rows].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const safeSlug = item.title
      .toLowerCase()
      .replace(/\s+/g, '-')
      .replace(/[^a-z0-9-_ğüşıöç]/gi, '')
      .slice(0, 40);
    const link = document.createElement('a');
    link.href = url;
    link.download = `unirny-${item.type}-${safeSlug || item.id.slice(0, 8)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success('Katılımcı listesi CSV olarak indirildi.');
  };

  return (
    <div className="space-y-8">
      {/* Yeni Oylama / Çekiliş Oluşturma Formu */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {type === 'poll' ? (
              <BarChart2 className="w-5 h-5 text-primary" />
            ) : (
              <Gift className="w-5 h-5 text-amber-500" />
            )}
            Yeni Oylama veya Çekiliş Oluştur
          </CardTitle>
          <CardDescription>
            Ana sayfada yayınlanacak çok seçenekli oylamalar veya tek tıkla katılım çekilişleri oluşturun.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="space-y-5">
            {/* Tür Seçimi */}
            <div className="space-y-2">
              <label className="text-sm font-medium">Tür Seçimi *</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setType('poll')}
                  className={`flex min-h-[48px] items-center gap-3 rounded-xl border p-3 text-left transition-all ${
                    type === 'poll'
                      ? 'border-primary bg-primary/10 text-foreground ring-1 ring-primary/30'
                      : 'border-border bg-background hover:bg-muted/50 text-muted-foreground'
                  }`}
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
                    <BarChart2 className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground">Oylama</p>
                    <p className="text-xs text-muted-foreground">A / B veya çok seçenekli anket</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setType('giveaway')}
                  className={`flex min-h-[48px] items-center gap-3 rounded-xl border p-3 text-left transition-all ${
                    type === 'giveaway'
                      ? 'border-amber-500 bg-amber-500/10 text-foreground ring-1 ring-amber-500/30'
                      : 'border-border bg-background hover:bg-muted/50 text-muted-foreground'
                  }`}
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400">
                    <Gift className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground">Çekiliş</p>
                    <p className="text-xs text-muted-foreground">Tek tıkla katılım ve rastgele kazanan</p>
                  </div>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Başlık *</label>
                <Input
                  placeholder={
                    type === 'poll'
                      ? "Örn: Junior Night'ta hangi sanatçı sahne alsın?"
                      : 'Örn: Junior Night VIP Bilet Çekilişi'
                  }
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Bitiş Tarihi / Saati (Opsiyonel)</label>
                <Input
                  type="datetime-local"
                  value={endsAt}
                  onChange={(e) => setEndsAt(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Kısa Açıklama (Opsiyonel)</label>
              <Textarea
                placeholder="Katılım şartları, ödül detayları veya oylama hakkında kısa bilgi..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
              />
            </div>

            {/* Oylama Seçenekleri */}
            {type === 'poll' ? (
              <div className="space-y-3 rounded-xl border bg-muted/20 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <label className="text-sm font-semibold">Oylama Seçenekleri *</label>
                    <p className="text-xs text-muted-foreground">
                      En az 2, en fazla 8 şık ekleyebilirsiniz.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleAddOption}
                    disabled={options.length >= 8}
                  >
                    <Plus className="w-4 h-4 mr-1" />
                    Seçenek Ekle
                  </Button>
                </div>

                <div className="space-y-2.5">
                  {options.map((opt, idx) => {
                    const letter = String.fromCharCode(65 + idx);
                    return (
                      <div key={idx} className="flex items-center gap-2">
                        <span className="flex h-10 sm:h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-xs font-bold text-muted-foreground">
                          {letter}
                        </span>
                        <Input
                          placeholder={`${letter} Seçeneği`}
                          value={opt}
                          onChange={(e) => handleOptionChange(idx, e.target.value)}
                          required
                        />
                        {options.length > 2 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => handleRemoveOption(idx)}
                            className="text-muted-foreground hover:text-destructive shrink-0"
                            title="Seçeneği Kaldır"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <label className="text-sm font-medium">Katılım Butonu Metni</label>
                <Input
                  placeholder="Çekilişe Katıl"
                  value={buttonText}
                  onChange={(e) => setButtonText(e.target.value)}
                />
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t">
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant={isActive ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setIsActive(true)}
                >
                  <Eye className="w-3.5 h-3.5 mr-1.5" />
                  Yayında Başlat
                </Button>
                <Button
                  type="button"
                  variant={!isActive ? 'secondary' : 'outline'}
                  size="sm"
                  onClick={() => setIsActive(false)}
                >
                  <EyeOff className="w-3.5 h-3.5 mr-1.5" />
                  Gizli Taslak
                </Button>
              </div>

              <Button type="submit" disabled={isSubmitting} className="w-full sm:w-auto">
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                    Kaydediliyor...
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4 mr-1.5" />
                    {type === 'poll' ? 'Oylamayı Yayınla' : 'Çekilişi Yayınla'}
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Mevcut Oylamalar & Çekilişler Listesi */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-bold">
            Mevcut Oylamalar &amp; Çekilişler ({items.length})
          </h3>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={loadPolls}
            disabled={loading}
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin mr-1.5" />
            ) : (
              <RefreshCw className="w-4 h-4 mr-1.5" />
            )}
            Sonuçları Yenile
          </Button>
        </div>

        {loadError && (
          <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
            <code>polls_giveaways</code> tablosu okunurken hata oluştu: {loadError}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-10 text-sm text-muted-foreground gap-2">
            <Loader2 className="w-5 h-5 animate-spin" />
            Yükleniyor...
          </div>
        ) : items.length === 0 ? (
          <Card className="p-8 text-center border-dashed">
            <p className="text-sm text-muted-foreground">
              Henüz oylama veya çekiliş oluşturulmadı.
            </p>
          </Card>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {items.map((item) => {
              const itemEntries = entries.filter((e) => e.poll_id === item.id);
              const totalCount = itemEntries.length;
              const parsedOptions = parsePollOptions(item.options);
              const expired = isPollExpired(item.ends_at);
              const winner = item.winner_user_id ? profilesMap[item.winner_user_id] : null;
              const isBusy = busyId === item.id;

              return (
                <Card key={item.id} className="flex flex-col justify-between overflow-hidden">
                  <CardHeader className="space-y-2.5 pb-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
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
                        {item.is_active ? (
                          <Badge className="bg-emerald-600 text-white">Yayında</Badge>
                        ) : (
                          <Badge variant="outline" className="text-muted-foreground">
                            Gizli
                          </Badge>
                        )}
                        {expired && (
                          <Badge variant="destructive">Süresi Doldu</Badge>
                        )}
                      </div>

                      <Badge variant="secondary" className="gap-1 font-semibold">
                        <Users className="w-3 h-3" />
                        {totalCount} {item.type === 'poll' ? 'Oy' : 'Katılımcı'}
                      </Badge>
                    </div>

                    <div>
                      <CardTitle className="text-lg break-words">{item.title}</CardTitle>
                      {item.description && (
                        <CardDescription className="mt-1 break-words">
                          {item.description}
                        </CardDescription>
                      )}
                    </div>

                    {item.ends_at && (
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Calendar className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          Bitiş:{' '}
                          {new Date(item.ends_at).toLocaleString('tr-TR', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    )}
                  </CardHeader>

                  <CardContent className="space-y-4 flex-1 flex flex-col justify-between">
                    {/* Oylama Sonuç Çubukları */}
                    {item.type === 'poll' && parsedOptions.length > 0 && (
                      <div className="space-y-2.5">
                        {parsedOptions.map((opt) => {
                          const optVotes = itemEntries.filter(
                            (e) => e.selected_option === opt.id || e.selected_option === opt.label
                          ).length;
                          const percent = totalCount > 0 ? Math.round((optVotes / totalCount) * 100) : 0;

                          return (
                            <div key={opt.id} className="space-y-1">
                              <div className="flex items-center justify-between gap-2 text-xs">
                                <span className="font-medium text-foreground break-words">
                                  {opt.label}
                                </span>
                                <span className="text-muted-foreground shrink-0 font-semibold">
                                  {optVotes} oy (%{percent})
                                </span>
                              </div>
                              <div className="h-2.5 w-full rounded-full bg-muted overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-primary transition-all duration-500"
                                  style={{ width: `${percent}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Çekiliş Kazanan Kutusu */}
                    {item.type === 'giveaway' && (
                      <div className="space-y-3">
                        {item.winner_user_id ? (
                          <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 space-y-1">
                            <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                              <Trophy className="w-4 h-4 shrink-0" />
                              <span>Seçilen Kazanan</span>
                            </div>
                            <p className="text-sm font-bold text-foreground break-words">
                              {winner?.name || 'İsimsiz Kullanıcı'}
                            </p>
                            {winner?.email && (
                              <p className="text-xs text-muted-foreground break-all">
                                {winner.email}
                              </p>
                            )}
                          </div>
                        ) : (
                          <div className="rounded-xl border border-dashed p-3 text-xs text-muted-foreground">
                            Henüz kazanan belirlenmedi. Katılımcılar arasından rastgele kazanan seçebilirsiniz.
                          </div>
                        )}
                      </div>
                    )}

                    {/* Alt Aksiyon Çubuğu */}
                    <div className="flex flex-wrap items-center gap-2 pt-3 border-t">
                      {item.type === 'giveaway' && (
                        <Button
                          type="button"
                          size="sm"
                          disabled={isBusy || totalCount === 0}
                          onClick={() => handlePickRandomWinner(item)}
                          className="bg-amber-600 hover:bg-amber-700 text-white"
                        >
                          {isBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                          ) : (
                            <Dices className="w-3.5 h-3.5 mr-1.5" />
                          )}
                          {item.winner_user_id ? 'Yeni Kazanan Seç' : 'Rastgele Kazanan Seç'}
                        </Button>
                      )}

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={totalCount === 0}
                        onClick={() => handleExportParticipantsCsv(item)}
                      >
                        <FileDown className="w-3.5 h-3.5 mr-1.5" />
                        CSV İndir
                      </Button>

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => handleToggleActive(item)}
                      >
                        {item.is_active ? (
                          <>
                            <EyeOff className="w-3.5 h-3.5 mr-1.5" />
                            Gizle
                          </>
                        ) : (
                          <>
                            <Eye className="w-3.5 h-3.5 mr-1.5" />
                            Yayınla
                          </>
                        )}
                      </Button>

                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        disabled={isBusy}
                        onClick={() => handleDelete(item)}
                        className="ml-auto text-destructive hover:bg-destructive/10 hover:text-destructive"
                        title="Sil"
                        aria-label="Sil"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
