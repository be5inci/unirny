'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  FileText,
  Flag,
  Loader2,
  MessageSquare,
  MessagesSquare,
  RefreshCw,
  ShieldCheck,
  UserRound,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';

import { createClient } from '@/utils/supabase/client';
import { getInitials } from '@/lib/avatar';
import { triggerHaptic } from '@/lib/confetti';
import {
  REPORT_STATUS_META,
  REPORT_TARGET_LABELS,
  type ReportRow,
  type ReportStatus,
  type ReportTargetType,
} from '@/lib/reports';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { VerifiedBadge } from '@/components/common/VerifiedBadge';

interface MiniProfile {
  id: string;
  name?: string | null;
  email?: string | null;
  avatar_url?: string | null;
  avatar?: string | null;
  platform_role?: string | null;
  is_verified?: boolean | null;
}

interface ResolvedTargetInfo {
  href: string | null;
  label: string;
  preview?: string | null;
  missing?: boolean;
}

interface HydratedReport extends ReportRow {
  reporter: MiniProfile | null;
  resolver: MiniProfile | null;
  target: ResolvedTargetInfo;
}

type StatusFilter = 'all' | ReportStatus;

interface AdminReportsTabProps {
  currentAdminId?: string | null;
  onPendingCountChange?: (count: number) => void;
}

const FILTER_OPTIONS: Array<{ value: StatusFilter; label: string }> = [
  { value: 'all', label: 'Tümü' },
  { value: 'pending', label: 'Bekliyor' },
  { value: 'reviewed', label: 'İncelendi' },
  { value: 'resolved', label: 'Çözüldü' },
  { value: 'dismissed', label: 'Reddedildi' },
];

function formatDateTr(dateStr?: string | null): string {
  if (!dateStr) return '—';
  const dt = new Date(dateStr);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleString('tr-TR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getTargetIcon(type: ReportTargetType) {
  switch (type) {
    case 'forum_thread':
      return <MessagesSquare className="h-3.5 w-3.5" aria-hidden="true" />;
    case 'forum_reply':
      return <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />;
    case 'post':
      return <FileText className="h-3.5 w-3.5" aria-hidden="true" />;
    case 'user':
      return <UserRound className="h-3.5 w-3.5" aria-hidden="true" />;
    default:
      return <Flag className="h-3.5 w-3.5" aria-hidden="true" />;
  }
}

export function AdminReportsTab({
  currentAdminId,
  onPendingCountChange,
}: AdminReportsTabProps) {
  const supabase = useMemo(() => createClient(), []);

  const [reports, setReports] = useState<HydratedReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [updatingKey, setUpdatingKey] = useState<string | null>(null);

  const fetchReports = useCallback(
    async (silent = false) => {
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      try {
        const { data, error } = await supabase
          .from('reports')
          .select(
            'id, reporter_id, target_type, target_id, reason, details, status, admin_note, resolved_by, created_at, updated_at'
          )
          .order('created_at', { ascending: false })
          .limit(200);

        if (error) {
          console.error('Şikayetler yüklenirken hata:', error);
          toast.error('Şikayetler yüklenemedi: ' + error.message);
          return;
        }

        const rawReports = (data || []) as ReportRow[];

        const profileIds = new Set<string>();
        const threadIds = new Set<string>();
        const replyIds = new Set<string>();
        const postIds = new Set<string>();

        for (const r of rawReports) {
          if (r.reporter_id) profileIds.add(r.reporter_id);
          if (r.resolved_by) profileIds.add(r.resolved_by);
          if (r.target_type === 'user' && r.target_id) profileIds.add(r.target_id);
          if (r.target_type === 'forum_thread' && r.target_id) threadIds.add(r.target_id);
          if (r.target_type === 'forum_reply' && r.target_id) replyIds.add(r.target_id);
          if (r.target_type === 'post' && r.target_id) postIds.add(r.target_id);
        }

        const [profilesRes, threadsRes, repliesRes, postsRes] = await Promise.all([
          profileIds.size > 0
            ? supabase
                .from('profiles')
                .select('id, name, email, avatar_url, avatar, platform_role, is_verified')
                .in('id', Array.from(profileIds))
            : Promise.resolve({ data: [] as MiniProfile[], error: null }),
          threadIds.size > 0
            ? supabase
                .from('forum_threads')
                .select('id, title')
                .in('id', Array.from(threadIds))
            : Promise.resolve({ data: [] as Array<{ id: string; title: string }>, error: null }),
          replyIds.size > 0
            ? supabase
                .from('forum_replies')
                .select('id, thread_id, content')
                .in('id', Array.from(replyIds))
            : Promise.resolve({
                data: [] as Array<{ id: string; thread_id: string; content: string | null }>,
                error: null,
              }),
          postIds.size > 0
            ? supabase
                .from('posts')
                .select('id, content')
                .in('id', Array.from(postIds))
            : Promise.resolve({
                data: [] as Array<{ id: string; content: string | null }>,
                error: null,
              }),
        ]);

        const profilesMap = new Map<string, MiniProfile>();
        for (const p of (profilesRes.data || []) as MiniProfile[]) {
          profilesMap.set(p.id, p);
        }

        const threadsMap = new Map<string, { id: string; title: string }>();
        for (const t of (threadsRes.data || []) as Array<{ id: string; title: string }>) {
          threadsMap.set(t.id, t);
        }

        const repliesMap = new Map<
          string,
          { id: string; thread_id: string; content: string | null }
        >();
        for (const rep of (repliesRes.data || []) as Array<{
          id: string;
          thread_id: string;
          content: string | null;
        }>) {
          repliesMap.set(rep.id, rep);
        }

        const postsMap = new Map<string, { id: string; content: string | null }>();
        for (const post of (postsRes.data || []) as Array<{
          id: string;
          content: string | null;
        }>) {
          postsMap.set(post.id, post);
        }

        const hydrated: HydratedReport[] = rawReports.map((r) => {
          let target: ResolvedTargetInfo = {
            href: null,
            label: `Hedef #${r.target_id.slice(0, 8)}`,
          };

          if (r.target_type === 'forum_thread') {
            const thread = threadsMap.get(r.target_id);
            target = thread
              ? {
                  href: `/forum/${thread.id}`,
                  label: 'Konuya Git',
                  preview: thread.title,
                }
              : {
                  href: `/forum/${r.target_id}`,
                  label: 'Konuya Git',
                  preview: 'Konu silinmiş veya bulunamadı',
                  missing: true,
                };
          } else if (r.target_type === 'forum_reply') {
            const reply = repliesMap.get(r.target_id);
            target = reply
              ? {
                  href: `/forum/${reply.thread_id}#reply-${reply.id}`,
                  label: 'Yanıta Git',
                  preview: reply.content?.trim() || 'Görsel / dosya eki içeren yanıt',
                }
              : {
                  href: null,
                  label: 'Yanıt Bulunamadı',
                  preview: 'Yanıt silinmiş olabilir',
                  missing: true,
                };
          } else if (r.target_type === 'user') {
            const targetUser = profilesMap.get(r.target_id);
            target = {
              href: `/users/${r.target_id}`,
              label: 'Profile Git',
              preview: targetUser
                ? `${targetUser.name || 'İsimsiz Üye'}${targetUser.email ? ` (${targetUser.email})` : ''}`
                : 'Kullanıcı bulunamadı',
              missing: !targetUser,
            };
          } else if (r.target_type === 'post') {
            const post = postsMap.get(r.target_id);
            target = {
              href: `/feed#post-${r.target_id}`,
              label: 'Akışta Gör',
              preview: post
                ? post.content?.trim() || 'Medya / anket içeren gönderi'
                : 'Gönderi silinmiş veya bulunamadı',
              missing: !post,
            };
          } else if (r.target_type === 'other' && r.reason === 'Profil Onayı Talebi') {
            const requester = profilesMap.get(r.reporter_id);
            target = {
              href: `/users/${r.reporter_id}`,
              label: 'Profile Git',
              preview: requester
                ? `${requester.name || 'Üye'} — Üye & Moderasyon sekmesinden Mavi Tik verebilirsiniz`
                : 'Profil Onayı Talebi',
            };
          }

          return {
            ...r,
            reporter: profilesMap.get(r.reporter_id) ?? null,
            resolver: r.resolved_by ? profilesMap.get(r.resolved_by) ?? null : null,
            target,
          };
        });

        setReports(hydrated);
        setNoteDrafts((prev) => {
          const next: Record<string, string> = { ...prev };
          for (const item of hydrated) {
            if (!(item.id in next)) {
              next[item.id] = item.admin_note || '';
            }
          }
          return next;
        });

        const pendingTotal = hydrated.filter((r) => r.status === 'pending').length;
        onPendingCountChange?.(pendingTotal);
      } catch (err) {
        console.error('Şikayet yükleme hatası:', err);
        toast.error('Şikayetler yüklenirken beklenmeyen bir hata oluştu.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [supabase, onPendingCountChange]
  );

  useEffect(() => {
    void fetchReports(false);
  }, [fetchReports]);

  const counts = useMemo(() => {
    let pending = 0;
    let reviewed = 0;
    let resolved = 0;
    let dismissed = 0;
    for (const r of reports) {
      if (r.status === 'pending') pending += 1;
      else if (r.status === 'reviewed') reviewed += 1;
      else if (r.status === 'resolved') resolved += 1;
      else if (r.status === 'dismissed') dismissed += 1;
    }
    return {
      all: reports.length,
      pending,
      reviewed,
      resolved,
      dismissed,
    };
  }, [reports]);

  const filteredReports = useMemo(() => {
    if (statusFilter === 'all') return reports;
    return reports.filter((r) => r.status === statusFilter);
  }, [reports, statusFilter]);

  const handleUpdateStatus = async (report: HydratedReport, nextStatus: ReportStatus) => {
    const draftNote = (noteDrafts[report.id] ?? report.admin_note ?? '').trim();
    const actionKey = `${report.id}:${nextStatus}`;
    setUpdatingKey(actionKey);

    try {
      const nowIso = new Date().toISOString();
      const { error } = await supabase
        .from('reports')
        .update({
          status: nextStatus,
          admin_note: draftNote || null,
          resolved_by: currentAdminId ?? null,
          updated_at: nowIso,
        })
        .eq('id', report.id);

      if (error) {
        toast.error('Şikayet durumu güncellenemedi: ' + error.message);
        return;
      }

      triggerHaptic(10);
      setReports((prev) => {
        const updated = prev.map((item) =>
          item.id === report.id
            ? {
                ...item,
                status: nextStatus,
                admin_note: draftNote || null,
                resolved_by: currentAdminId ?? item.resolved_by,
                updated_at: nowIso,
              }
            : item
        );
        const nextPending = updated.filter((r) => r.status === 'pending').length;
        onPendingCountChange?.(nextPending);
        return updated;
      });

      const statusLabel = REPORT_STATUS_META[nextStatus].label;
      toast.success(`Şikayet durumu "${statusLabel}" olarak güncellendi.`);
    } catch {
      toast.error('Durum güncellenirken beklenmeyen bir hata oluştu.');
    } finally {
      setUpdatingKey(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Üst Özet Kartları */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        <Card className="rounded-2xl border-amber-500/25 bg-amber-500/[0.04] p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="space-y-1">
              <p className="text-xs font-medium text-amber-700 dark:text-amber-300">
                Bekleyen Şikayet
              </p>
              <p className="text-2xl font-bold tracking-tight tabular-nums text-amber-700 dark:text-amber-300 sm:text-3xl">
                {loading ? '—' : counts.pending.toLocaleString('tr-TR')}
              </p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
          </div>
        </Card>

        <Card className="rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">İncelendi</p>
              <p className="text-2xl font-bold tracking-tight tabular-nums sm:text-3xl">
                {loading ? '—' : counts.reviewed.toLocaleString('tr-TR')}
              </p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-sky-500/12 text-sky-600 dark:text-sky-400">
              <Eye className="h-5 w-5" aria-hidden="true" />
            </div>
          </div>
        </Card>

        <Card className="rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">Çözüldü</p>
              <p className="text-2xl font-bold tracking-tight tabular-nums sm:text-3xl">
                {loading ? '—' : counts.resolved.toLocaleString('tr-TR')}
              </p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </div>
          </div>
        </Card>

        <Card className="rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">Toplam Bildirim</p>
              <p className="text-2xl font-bold tracking-tight tabular-nums sm:text-3xl">
                {loading ? '—' : counts.all.toLocaleString('tr-TR')}
              </p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-primary/12 text-primary">
              <Flag className="h-5 w-5" aria-hidden="true" />
            </div>
          </div>
        </Card>
      </div>

      {/* 2. Filtre & Şikayet Listesi */}
      <Card className="rounded-2xl">
        <CardHeader className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 tracking-tight">
                <ShieldCheck className="h-5 w-5 text-primary" aria-hidden="true" />
                <span>Şikayet &amp; Rapor Yönetimi</span>
              </CardTitle>
              <CardDescription className="mt-1">
                Kullanıcılardan gelen içerik ve profil bildirimlerini inceleyin, yönetici notu ekleyin ve sonuçlandırın.
              </CardDescription>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void fetchReports(true)}
              disabled={refreshing || loading}
              className="w-fit gap-1.5"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              Yenile
            </Button>
          </div>

          {/* Durum Filtre Hapları */}
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Şikayet durum filtresi">
            {FILTER_OPTIONS.map((opt) => {
              const active = statusFilter === opt.value;
              const pillCount = counts[opt.value];
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    triggerHaptic(6);
                    setStatusFilter(opt.value);
                  }}
                  className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all duration-150 active:scale-[0.97] ${
                    active
                      ? 'border-primary bg-primary text-primary-foreground shadow-xs'
                      : 'border-black/8 dark:border-white/10 bg-background text-muted-foreground hover:bg-muted/70 hover:text-foreground'
                  }`}
                >
                  <span>{opt.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                      active
                        ? 'bg-white/20 text-primary-foreground'
                        : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    {pillCount}
                  </span>
                </button>
              );
            })}
          </div>
        </CardHeader>

        <CardContent>
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="rounded-2xl border border-black/5 dark:border-white/8 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="h-5 w-44 animate-pulse rounded-full bg-muted" />
                    <div className="h-4 w-28 animate-pulse rounded bg-muted/70" />
                  </div>
                  <div className="h-12 w-full animate-pulse rounded-xl bg-muted/50" />
                  <div className="h-9 w-64 animate-pulse rounded-xl bg-muted/40" />
                </div>
              ))}
            </div>
          ) : filteredReports.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-black/10 dark:border-white/10 py-14 px-4 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
                <Flag className="h-5 w-5" aria-hidden="true" />
              </div>
              <p className="text-sm font-semibold tracking-tight">
                {statusFilter === 'all'
                  ? 'Henüz kayıtlı şikayet bulunmuyor'
                  : 'Bu durumda şikayet bulunmuyor'}
              </p>
              <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                {statusFilter === 'pending'
                  ? 'Harika! Bekleyen şikayetlerin tamamı incelendi.'
                  : 'Farklı bir durum filtresi seçerek diğer bildirimleri görüntüleyebilirsiniz.'}
              </p>
              {statusFilter !== 'all' && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setStatusFilter('all')}
                  className="mt-3"
                >
                  Tüm Şikayetleri Göster
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {filteredReports.map((report) => {
                const statusMeta = REPORT_STATUS_META[report.status] ?? REPORT_STATUS_META.pending;
                const reporterName = report.reporter?.name?.trim() || 'Bilinmeyen Üye';
                const reporterAvatar = report.reporter?.avatar_url || report.reporter?.avatar || null;
                const noteValue = noteDrafts[report.id] ?? report.admin_note ?? '';
                const isRowBusy = updatingKey?.startsWith(`${report.id}:`) ?? false;

                return (
                  <article
                    key={report.id}
                    className={`rounded-2xl border bg-card p-4 sm:p-5 space-y-4 transition-colors ${
                      report.status === 'pending'
                        ? 'border-amber-500/25 shadow-[0_2px_12px_-4px_rgba(245,158,11,0.14)]'
                        : 'border-black/6 dark:border-white/10'
                    }`}
                  >
                    {/* Üst Rozetler & Tarih */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge
                          variant="outline"
                          className={`rounded-full font-semibold ${statusMeta.badgeClass}`}
                        >
                          {statusMeta.label}
                        </Badge>
                        <Badge
                          variant="secondary"
                          className="gap-1 rounded-full"
                        >
                          {getTargetIcon(report.target_type)}
                          <span>{REPORT_TARGET_LABELS[report.target_type] || report.target_type}</span>
                        </Badge>
                        <Badge
                          variant="outline"
                          className="rounded-full border-destructive/25 bg-destructive/8 text-destructive"
                        >
                          {report.reason}
                        </Badge>
                      </div>

                      <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground tabular-nums">
                        <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                        {formatDateTr(report.created_at)}
                      </span>
                    </div>

                    {/* Şikayet Eden & Hedef Kartı */}
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      {/* Şikayet Eden */}
                      <div className="flex items-center justify-between gap-3 rounded-2xl border border-black/5 dark:border-white/8 bg-muted/30 p-3">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <Avatar className="h-9 w-9 shrink-0 ring-1 ring-black/8 dark:ring-white/10">
                            {reporterAvatar && (
                              <AvatarImage
                                src={reporterAvatar}
                                alt={reporterName}
                                className="object-cover"
                              />
                            )}
                            <AvatarFallback className="bg-primary/12 text-xs font-bold text-primary">
                              {getInitials(report.reporter?.name, report.reporter?.email)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <p className="text-[11px] font-medium text-muted-foreground">
                              Şikayet Eden
                            </p>
                            <Link
                              href={`/users/${report.reporter_id}`}
                              className="inline-flex items-center gap-1 max-w-full text-sm font-semibold tracking-tight text-foreground hover:text-primary transition-colors"
                            >
                              <span className="truncate">{reporterName}</span>
                              <VerifiedBadge
                                isVerified={report.reporter?.is_verified}
                                platformRole={report.reporter?.platform_role}
                                size="xs"
                              />
                            </Link>
                            {report.reporter?.email && (
                              <p className="truncate text-[11px] text-muted-foreground">
                                {report.reporter.email}
                              </p>
                            )}
                          </div>
                        </div>

                        <Button
                          size="xs"
                          variant="ghost"
                          render={<Link href={`/users/${report.reporter_id}`} />}
                          className="shrink-0 gap-1 text-xs"
                        >
                          Profil
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </Button>
                      </div>

                      {/* Hedef İçerik & Hızlı Git Linki */}
                      <div className="flex items-center justify-between gap-3 rounded-2xl border border-black/5 dark:border-white/8 bg-muted/30 p-3">
                        <div className="min-w-0 flex-1">
                          <p className="text-[11px] font-medium text-muted-foreground">
                            Bildirilen Hedef ({REPORT_TARGET_LABELS[report.target_type]})
                          </p>
                          <p
                            className={`mt-0.5 line-clamp-2 text-xs font-medium break-words ${
                              report.target.missing ? 'italic text-muted-foreground' : 'text-foreground'
                            }`}
                          >
                            {report.target.preview || `ID: ${report.target_id}`}
                          </p>
                        </div>

                        {report.target.href && (
                          <Button
                            size="sm"
                            variant="outline"
                            render={<Link href={report.target.href} />}
                            className="shrink-0 gap-1.5"
                          >
                            <span>{report.target.label}</span>
                            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                        )}
                      </div>
                    </div>

                    {/* Kullanıcının Açıklaması */}
                    {report.details && (
                      <div className="rounded-2xl border border-black/5 dark:border-white/8 bg-muted/20 px-3.5 py-2.5">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                          Kullanıcı Açıklaması
                        </p>
                        <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground/90">
                          {report.details}
                        </p>
                      </div>
                    )}

                    {/* Admin Notu & Durum Güncelleme */}
                    <div className="space-y-3 border-t border-black/5 dark:border-white/8 pt-3.5">
                      <div className="space-y-1.5">
                        <label
                          htmlFor={`admin-note-${report.id}`}
                          className="block text-xs font-medium text-muted-foreground"
                        >
                          Admin Notu (Opsiyonel)
                        </label>
                        <Textarea
                          id={`admin-note-${report.id}`}
                          value={noteValue}
                          onChange={(e) =>
                            setNoteDrafts((prev) => ({ ...prev, [report.id]: e.target.value }))
                          }
                          rows={2}
                          placeholder="İnceleme sonucu veya alınan aksiyon hakkında not ekleyin..."
                          className="rounded-xl text-sm"
                          disabled={isRowBusy}
                        />
                      </div>

                      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                        <div className="text-[11px] text-muted-foreground">
                          {report.resolved_by ? (
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Clock className="h-3 w-3" aria-hidden="true" />
                              Son işlem: {report.resolver?.name || 'Yönetici'} ·{' '}
                              {formatDateTr(report.updated_at)}
                            </span>
                          ) : (
                            <span>Henüz bir moderatör tarafından işlenmedi.</span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant={report.status === 'reviewed' ? 'secondary' : 'outline'}
                            disabled={isRowBusy}
                            onClick={() => void handleUpdateStatus(report, 'reviewed')}
                            className="gap-1.5"
                          >
                            {updatingKey === `${report.id}:reviewed` ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                            ) : (
                              <Eye className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                            )}
                            İncelendi
                          </Button>

                          <Button
                            type="button"
                            size="sm"
                            disabled={isRowBusy}
                            onClick={() => void handleUpdateStatus(report, 'resolved')}
                            className="gap-1.5 bg-emerald-600 text-white hover:bg-emerald-700"
                          >
                            {updatingKey === `${report.id}:resolved` ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                            ) : (
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            Çözüldü
                          </Button>

                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={isRowBusy}
                            onClick={() => void handleUpdateStatus(report, 'dismissed')}
                            className="gap-1.5 text-muted-foreground hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
                          >
                            {updatingKey === `${report.id}:dismissed` ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                            ) : (
                              <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            Reddedildi
                          </Button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
