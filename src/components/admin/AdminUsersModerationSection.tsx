'use client';

import { useEffect, useId, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Award,
  BadgeCheck,
  BookOpen,
  Building2,
  Calendar,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  FileCheck2,
  GraduationCap,
  Loader2,
  Mail,
  MapPin,
  Search,
  Shield,
  ShieldAlert,
  Sparkles,
  Target,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'sonner';

import { createClient } from '@/utils/supabase/client';
import { getInitials } from '@/lib/avatar';
import { normalizeExternalUrl } from '@/lib/about';
import { triggerHaptic } from '@/lib/confetti';
import { useIsMobile } from '@/hooks/use-is-mobile';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { VerifiedBadge } from '@/components/common/VerifiedBadge';
import { GroupedCard } from '@/components/ui/grouped-list';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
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
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer';

export interface AdminProfileRow {
  id: string;
  name?: string | null;
  email?: string | null;
  avatar_url?: string | null;
  avatar?: string | null;
  city?: string | null;
  university?: string | null;
  faculty?: string | null;
  major?: string | null;
  department?: string | null;
  class_level?: string | null;
  purpose?: string | null;
  interests?: string[] | null;
  skills?: string[] | null;
  social_links?: Record<string, string> | string | null;
  platform_role?: string | null;
  is_verified?: boolean | null;
  karma_score?: number | null;
  kvkk_accepted_at?: string | null;
  terms_accepted_at?: string | null;
  marketing_consent?: boolean | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export const ADMIN_PROFILE_SELECT =
  'id, name, email, avatar_url, avatar, city, university, faculty, major, class_level, purpose, interests, skills, social_links, platform_role, is_verified, karma_score, kvkk_accepted_at, terms_accepted_at, marketing_consent, created_at, updated_at';

export interface UpdatedProfileAuthState {
  id: string;
  platform_role: string | null;
  is_verified: boolean | null;
}

interface AdminUsersModerationSectionProps {
  users: AdminProfileRow[];
  totalUsersCount: number;
  adminUsersCount: number;
  recent7DaysCount: number;
  loading: boolean;
  canManageUsers: boolean;
  isSuperAdmin: boolean;
  currentProfileId?: string | null;
  actionLoadingId: string | null;
  onUpdateRole: (
    userId: string,
    newRole: string
  ) => Promise<UpdatedProfileAuthState | null>;
  onToggleVerified: (
    userId: string,
    nextVerified: boolean
  ) => Promise<UpdatedProfileAuthState | null>;
  onDeleteUser: (user: AdminProfileRow) => void;
}

function formatDateTr(dateStr?: string | null, withTime = false): string {
  if (!dateStr) return 'Belirtilmemiş';
  const dt = new Date(dateStr);
  if (Number.isNaN(dt.getTime())) return 'Belirtilmemiş';
  if (withTime) {
    return dt.toLocaleString('tr-TR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  return dt.toLocaleDateString('tr-TR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function parseSocialLinks(
  raw: Record<string, string> | string | null | undefined
): Array<{ label: string; url: string }> {
  let obj: unknown = raw;
  if (typeof raw === 'string') {
    try {
      obj = JSON.parse(raw);
    } catch {
      return [];
    }
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return [];

  const entries: Array<{ label: string; url: string }> = [];
  for (const [key, val] of Object.entries(obj as Record<string, unknown>)) {
    if (typeof val !== 'string') continue;
    const normalized = normalizeExternalUrl(val);
    if (!normalized) continue;
    const label = key.charAt(0).toUpperCase() + key.slice(1);
    entries.push({ label, url: normalized });
  }
  return entries;
}

function renderRoleBadge(role?: string | null) {
  const normalized = (role || 'user').trim().toLowerCase();
  if (normalized === 'super_admin') {
    return (
      <Badge className="rounded-full bg-purple-600 text-white font-semibold hover:bg-purple-700">
        Süper Yönetici
      </Badge>
    );
  }
  if (normalized === 'founder' || normalized === 'kurucu') {
    return (
      <Badge className="rounded-full bg-indigo-600 text-white font-semibold hover:bg-indigo-700">
        Kurucu
      </Badge>
    );
  }
  if (normalized === 'admin') {
    return (
      <Badge className="rounded-full bg-blue-600 text-white font-semibold hover:bg-blue-700">
        Yönetici
      </Badge>
    );
  }
  if (normalized === 'moderator') {
    return (
      <Badge className="rounded-full bg-teal-600 text-white font-semibold hover:bg-teal-700">
        Moderatör
      </Badge>
    );
  }
  if (normalized === 'viewer') {
    return (
      <Badge
        variant="outline"
        className="rounded-full border-amber-500 text-amber-600 dark:text-amber-400"
      >
        İzleyici
      </Badge>
    );
  }
  return (
    <Badge variant="secondary" className="rounded-full">
      Standart Kullanıcı
    </Badge>
  );
}

export function AdminUsersModerationSection({
  users,
  totalUsersCount,
  adminUsersCount,
  recent7DaysCount,
  loading,
  canManageUsers,
  isSuperAdmin,
  currentProfileId,
  actionLoadingId,
  onUpdateRole,
  onToggleVerified,
  onDeleteUser,
}: AdminUsersModerationSectionProps) {
  const supabase = useMemo(() => createClient(), []);
  const isMobile = useIsMobile(768);
  const searchInputId = useId();

  const [searchQuery, setSearchQuery] = useState('');
  const [remoteSearchUsers, setRemoteSearchUsers] = useState<AdminProfileRow[] | null>(null);
  const [searchingRemote, setSearchingRemote] = useState(false);
  const [liveStatusMessage, setLiveStatusMessage] = useState('');
  const [inspectedUser, setInspectedUser] = useState<AdminProfileRow | null>(null);
  const [copiedField, setCopiedField] = useState<'email' | 'id' | null>(null);

  // Eğer kayıtlı toplam üye sayısı yerel listeden fazlaysa arama sırasında Supabase ilike sorgusu da çalıştır
  useEffect(() => {
    const trimmed = searchQuery.trim();
    setRemoteSearchUsers(null);

    if (!trimmed || totalUsersCount <= users.length) {
      setSearchingRemote(false);
      return;
    }

    const sanitized = trimmed.replace(/[%_,()]/g, ' ').trim();
    if (!sanitized) {
      setSearchingRemote(false);
      return;
    }

    let active = true;
    setSearchingRemote(true);
    const timer = window.setTimeout(async () => {
      const orFilter = `name.ilike.%${sanitized}%,email.ilike.%${sanitized}%`;
      const primaryRes = await supabase
        .from('profiles')
        .select(ADMIN_PROFILE_SELECT)
        .or(orFilter)
        .order('created_at', { ascending: false })
        .limit(100);

      let rows = primaryRes.data as AdminProfileRow[] | null;
      if (primaryRes.error) {
        const fallbackRes = await supabase
          .from('profiles')
          .select('*')
          .or(orFilter)
          .order('created_at', { ascending: false })
          .limit(100);
        rows = (fallbackRes.data || []) as AdminProfileRow[];
      }

      if (!active) return;
      setRemoteSearchUsers(rows || []);
      setSearchingRemote(false);
    }, 220);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [searchQuery, totalUsersCount, users.length, supabase]);

  // Yerel listedeki rol değişikliklerini uzak arama sonuçlarıyla da senkron tut
  useEffect(() => {
    setRemoteSearchUsers((prev) => {
      if (!prev) return prev;
      const byId = new Map(users.map((u) => [u.id, u]));
      return prev.map((row) => byId.get(row.id) ?? row);
    });
  }, [users]);

  // İncelenen kullanıcının rolü güncellendiğinde modal içini de senkron tut
  const activeInspectedUser = useMemo(() => {
    if (!inspectedUser) return null;
    return (
      users.find((u) => u.id === inspectedUser.id) ??
      remoteSearchUsers?.find((u) => u.id === inspectedUser.id) ??
      inspectedUser
    );
  }, [inspectedUser, users, remoteSearchUsers]);

  const displayedUsers = useMemo(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) return users;
    if (remoteSearchUsers !== null) return remoteSearchUsers;

    const q = trimmed.toLocaleLowerCase('tr-TR');
    return users.filter((u) => {
      const nameMatch = (u.name || '').toLocaleLowerCase('tr-TR').includes(q);
      const emailMatch = (u.email || '').toLocaleLowerCase('tr-TR').includes(q);
      return nameMatch || emailMatch;
    });
  }, [users, remoteSearchUsers, searchQuery]);

  // Ekran okuyucular için arama sonucunu gecikmeli (gürültüsüz) duyur
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setLiveStatusMessage('');
      return;
    }
    if (searchingRemote) return;

    const timer = window.setTimeout(() => {
      setLiveStatusMessage(
        displayedUsers.length === 0
          ? 'Aramanızla eşleşen üye bulunamadı.'
          : `${displayedUsers.length} üye listeleniyor.`
      );
    }, 350);

    return () => window.clearTimeout(timer);
  }, [searchQuery, displayedUsers.length, searchingRemote]);

  const copyToClipboard = async (
    value: string | null | undefined,
    field: 'email' | 'id',
    successMessage: string,
    errorMessage: string
  ) => {
    if (!value) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = value;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      triggerHaptic(8);
      setCopiedField(field);
      window.setTimeout(() => {
        setCopiedField((prev) => (prev === field ? null : prev));
      }, 2000);
      toast.success(successMessage);
    } catch {
      toast.error(errorMessage);
    }
  };

  const handleCopyEmail = async (email?: string | null) => {
    await copyToClipboard(email, 'email', 'E-posta kopyalandı', 'E-posta kopyalanamadı.');
  };

  const handleCopyUserId = async (userId?: string | null) => {
    await copyToClipboard(userId, 'id', 'Kullanıcı ID kopyalandı', 'Kullanıcı ID kopyalanamadı.');
  };

  const applyUpdatedProfileState = (updated?: UpdatedProfileAuthState | null) => {
    if (!updated) return;
    setInspectedUser((prev) =>
      prev && prev.id === updated.id
        ? {
            ...prev,
            platform_role: updated.platform_role,
            is_verified: updated.is_verified,
          }
        : prev
    );
    setRemoteSearchUsers((prev) =>
      prev
        ? prev.map((row) =>
            row.id === updated.id
              ? {
                  ...row,
                  platform_role: updated.platform_role,
                  is_verified: updated.is_verified,
                }
              : row
          )
        : prev
    );
  };

  const handleRoleSelectChange = async (userId: string, newRole: string) => {
    const updated = await onUpdateRole(userId, newRole);
    applyUpdatedProfileState(updated);
  };

  const handleVerifiedButtonToggle = async (userId: string, nextVerified: boolean) => {
    const updated = await onToggleVerified(userId, nextVerified);
    applyUpdatedProfileState(updated);
  };

  const renderInspectBody = (u: AdminProfileRow) => {
    const avatarSrc = u.avatar_url || u.avatar || null;
    const displayName = u.name?.trim() || 'İsimsiz Kullanıcı';
    const interestsList = Array.from(
      new Set((u.interests || []).map((t) => t.trim()).filter(Boolean))
    );
    const skillsList = Array.from(
      new Set((u.skills || []).map((t) => t.trim()).filter(Boolean))
    );
    const socialLinks = parseSocialLinks(u.social_links);
    const departmentOrMajor = u.major?.trim() || u.department?.trim() || null;

    const detailFields = [
      { label: 'Şehir', value: u.city, icon: MapPin },
      { label: 'Üniversite', value: u.university, icon: Building2 },
      { label: 'Fakülte', value: u.faculty, icon: GraduationCap },
      { label: 'Bölüm', value: departmentOrMajor, icon: BookOpen },
      { label: 'Sınıf', value: u.class_level, icon: BookOpen },
      { label: 'Platform Amacı', value: u.purpose, icon: Target },
    ];

    return (
      <div className="space-y-4">
        {/* Üst Kimlik Kartı */}
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-black/5 dark:border-white/8 bg-muted/30 p-4 text-center sm:flex-row sm:text-left">
          <Avatar className="h-16 w-16 shrink-0 ring-2 ring-background shadow-sm">
            {avatarSrc && (
              <AvatarImage src={avatarSrc} alt={displayName} className="object-cover" />
            )}
            <AvatarFallback className="bg-primary/12 text-lg font-bold text-primary">
              {getInitials(u.name, u.email)}
            </AvatarFallback>
          </Avatar>

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
              <h4 className="inline-flex items-center gap-1.5 text-base font-bold tracking-tight break-words">
                <span>{displayName}</span>
                <VerifiedBadge
                  isVerified={u.is_verified}
                  platformRole={u.platform_role}
                  size="sm"
                />
              </h4>
              {renderRoleBadge(u.platform_role)}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
              <Badge
                variant="outline"
                className="gap-1 rounded-full border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300 tabular-nums"
              >
                <Award className="h-3 w-3" aria-hidden="true" />
                Karma: {(u.karma_score ?? 0).toLocaleString('tr-TR')}
              </Badge>
              <button
                type="button"
                onClick={() => void handleCopyUserId(u.id)}
                className="inline-flex items-center gap-1 rounded-full border border-black/8 dark:border-white/10 bg-background/80 px-2 py-0.5 text-[11px] font-mono text-muted-foreground transition-colors hover:text-foreground cursor-pointer"
                title={u.id}
                aria-label="Kullanıcı kimliğini kopyala"
              >
                <span>ID: {u.id.slice(0, 8)}...</span>
                {copiedField === 'id' ? (
                  <Check className="h-3 w-3 text-emerald-600" aria-hidden="true" />
                ) : (
                  <Copy className="h-3 w-3 opacity-65" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <Button
            size="sm"
            variant="outline"
            render={<Link href={`/users/${u.id}`} onClick={() => setInspectedUser(null)} />}
            className="w-full sm:w-auto gap-1.5 shrink-0"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            Profili Gör
          </Button>
        </div>

        {/* Yetki & Mavi Tik Yönetimi (Yalnızca Admin / Super Admin) */}
        {canManageUsers &&
          !((u.platform_role || 'user').trim().toLowerCase() === 'super_admin' && !isSuperAdmin) && (
            <div className="rounded-2xl border border-black/6 dark:border-white/10 bg-muted/25 p-3.5 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Rütbe &amp; Doğrulama Yönetimi
              </p>
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-muted-foreground shrink-0">Rol:</span>
                  <Select
                    disabled={actionLoadingId === u.id}
                    value={
                      (() => {
                        const r = (u.platform_role || 'user').trim().toLowerCase();
                        if (r === 'super_admin') return 'super_admin';
                        if (r === 'admin') return 'admin';
                        if (r === 'moderator') return 'moderator';
                        if (r === 'viewer') return 'viewer';
                        return 'user';
                      })()
                    }
                    onValueChange={(val) => void handleRoleSelectChange(u.id, val || 'user')}
                  >
                    <SelectTrigger className="w-[175px] rounded-xl bg-background">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {isSuperAdmin && (
                        <SelectItem value="super_admin">Süper Yönetici</SelectItem>
                      )}
                      <SelectItem value="admin">Yönetici (Admin)</SelectItem>
                      <SelectItem value="moderator">Moderatör</SelectItem>
                      <SelectItem value="user">Standart Kullanıcı</SelectItem>
                      {(u.platform_role || '').trim().toLowerCase() === 'viewer' && (
                        <SelectItem value="viewer">İzleyici (Viewer)</SelectItem>
                      )}
                    </SelectContent>
                  </Select>
                </div>

                <Button
                  type="button"
                  size="sm"
                  variant={u.is_verified ? 'secondary' : 'outline'}
                  disabled={actionLoadingId === u.id}
                  onClick={() => void handleVerifiedButtonToggle(u.id, !Boolean(u.is_verified))}
                  className={`gap-1.5 ${
                    u.is_verified
                      ? 'border border-sky-500/30 bg-sky-500/15 text-sky-700 hover:bg-sky-500/25 dark:text-sky-300'
                      : ''
                  }`}
                >
                  {actionLoadingId === u.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <BadgeCheck className="h-4 w-4 text-sky-500" aria-hidden="true" />
                  )}
                  <span>{u.is_verified ? 'Mavi Tiki Kaldır' : 'Mavi Tik Ver'}</span>
                </Button>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Moderatör veya Yönetici rolü atandığında mavi tik otomatik olarak etkinleştirilir.
              </p>
            </div>
          )}

        {/* E-posta & Tarihler */}
        <GroupedCard>
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                <Mail className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-muted-foreground">E-posta</p>
                <p className="truncate text-sm font-medium text-foreground">
                  {u.email || 'Belirtilmemiş'}
                </p>
              </div>
            </div>
            {u.email && (
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => void handleCopyEmail(u.email)}
                className="gap-1 shrink-0"
              >
                {copiedField === 'email' ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-600" aria-hidden="true" />
                    Kopyalandı
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" aria-hidden="true" />
                    Kopyala
                  </>
                )}
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 divide-y divide-black/5 dark:divide-white/5 sm:grid-cols-2 sm:divide-x sm:divide-y-0">
            <div className="flex items-center gap-2.5 px-4 py-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                <Calendar className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-muted-foreground">Katılım Tarihi</p>
                <p className="text-xs font-medium tabular-nums text-foreground">
                  {formatDateTr(u.created_at, true)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 px-4 py-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                <Clock className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-muted-foreground">Son Güncelleme</p>
                <p className="text-xs font-medium tabular-nums text-foreground">
                  {formatDateTr(u.updated_at, true)}
                </p>
              </div>
            </div>
          </div>
        </GroupedCard>

        {/* Akademik & Kişisel Bilgiler */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {detailFields.map((field) => {
            const Icon = field.icon;
            return (
              <div
                key={field.label}
                className="flex items-start gap-2.5 rounded-2xl border border-black/5 dark:border-white/8 bg-card p-3"
              >
                <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-muted-foreground">{field.label}</p>
                  <p className="text-sm font-medium text-foreground break-words">
                    {field.value?.trim() || 'Belirtilmemiş'}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* İlgi Alanları */}
        {interestsList.length > 0 && (
          <div className="space-y-2 rounded-2xl border border-black/5 dark:border-white/8 bg-muted/20 p-3.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              İlgi Alanları
            </p>
            <div className="flex flex-wrap gap-1.5">
              {interestsList.map((tag, idx) => (
                <Badge
                  key={`${tag}-${idx}`}
                  variant="secondary"
                  className="rounded-full bg-primary/10 text-primary border-0"
                >
                  {tag}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {/* Yetenekler */}
        {skillsList.length > 0 && (
          <div className="space-y-2 rounded-2xl border border-black/5 dark:border-white/8 bg-muted/20 p-3.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Yetenekler
            </p>
            <div className="flex flex-wrap gap-1.5">
              {skillsList.map((skill, idx) => (
                <Badge
                  key={`${skill}-${idx}`}
                  variant="outline"
                  className="rounded-full bg-background/80"
                >
                  {skill}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {/* Sosyal Medya Linkleri */}
        {socialLinks.length > 0 && (
          <div className="space-y-2 rounded-2xl border border-black/5 dark:border-white/8 bg-muted/20 p-3.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Sosyal Medya Bağlantıları
            </p>
            <div className="flex flex-wrap gap-2">
              {socialLinks.map((item) => (
                <a
                  key={item.label}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-black/8 dark:border-white/10 bg-background px-3 py-1.5 text-xs font-medium text-foreground transition-all duration-150 hover:border-primary/40 hover:text-primary active:scale-[0.98]"
                >
                  <span>{item.label}</span>
                  <ExternalLink className="h-3 w-3 opacity-65" aria-hidden="true" />
                </a>
              ))}
            </div>
          </div>
        )}

        {/* Yasal Onaylar & İzinler */}
        <div className="space-y-2 rounded-2xl border border-black/5 dark:border-white/8 bg-muted/20 p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <FileCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Yasal Onaylar &amp; İzinler</span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div className="rounded-xl border border-black/5 dark:border-white/8 bg-background/80 px-3 py-2">
              <p className="text-[11px] text-muted-foreground">KVKK Onayı</p>
              <p className="text-xs font-medium tabular-nums text-foreground">
                {u.kvkk_accepted_at ? formatDateTr(u.kvkk_accepted_at) : 'Belirtilmemiş'}
              </p>
            </div>
            <div className="rounded-xl border border-black/5 dark:border-white/8 bg-background/80 px-3 py-2">
              <p className="text-[11px] text-muted-foreground">Kullanım Koşulları</p>
              <p className="text-xs font-medium tabular-nums text-foreground">
                {u.terms_accepted_at ? formatDateTr(u.terms_accepted_at) : 'Belirtilmemiş'}
              </p>
            </div>
            <div className="rounded-xl border border-black/5 dark:border-white/8 bg-background/80 px-3 py-2">
              <p className="text-[11px] text-muted-foreground">Pazarlama İzni</p>
              <p className="text-xs font-medium text-foreground">
                {u.marketing_consent ? 'Onaylı' : 'Onaysız'}
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* 1. Üst Özet İstatistik Kartları */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">Toplam Kayıtlı Üye</p>
              <p className="text-2xl font-bold tracking-tight tabular-nums sm:text-3xl">
                {loading ? '—' : totalUsersCount.toLocaleString('tr-TR')}
              </p>
            </div>
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/12 text-primary">
              <Users className="h-5 w-5" aria-hidden="true" />
            </div>
          </div>
        </Card>

        <Card className="p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">Yetkili / Moderatör</p>
              <p className="text-2xl font-bold tracking-tight tabular-nums sm:text-3xl">
                {loading ? '—' : adminUsersCount.toLocaleString('tr-TR')}
              </p>
            </div>
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-purple-500/12 text-purple-600 dark:text-purple-400">
              <Shield className="h-5 w-5" aria-hidden="true" />
            </div>
          </div>
        </Card>

        <Card className="p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">Son 7 Günde Katılan</p>
              <p className="text-2xl font-bold tracking-tight tabular-nums sm:text-3xl">
                {loading ? '—' : recent7DaysCount.toLocaleString('tr-TR')}
              </p>
            </div>
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
              <UserPlus className="h-5 w-5" aria-hidden="true" />
            </div>
          </div>
        </Card>
      </div>

      {/* 2. Üye Arama, Liste ve Rol Yönetimi */}
      <Card>
        <CardHeader className="space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="tracking-tight">Kayıtlı Üyeler &amp; Rol Yönetimi</CardTitle>
              <CardDescription className="mt-1">
                Rol Hiyerarşisi: Süper Yönetici (super_admin) &gt; Yönetici (admin) &gt; Moderatör
                (moderator) &gt; Standart Kullanıcı (user).
              </CardDescription>
            </div>
            <Badge variant="secondary" className="w-fit rounded-full tabular-nums">
              {displayedUsers.length.toLocaleString('tr-TR')} / {totalUsersCount.toLocaleString('tr-TR')} üye
            </Badge>
          </div>

          {/* Anlık İsim / Soyisim / E-posta Arama Çubuğu */}
          <search aria-label="Üye arama" className="space-y-1.5">
            <label
              htmlFor={searchInputId}
              className="block text-xs font-medium text-muted-foreground"
            >
              Üye Ara (İsim / Soyisim veya E-posta)
            </label>
            <div className="relative">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                id={searchInputId}
                name="member_search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Örn: Ahmet Yılmaz veya ahmet@ornek.com"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="search"
                className="h-11 rounded-2xl pl-10 pr-10 text-base sm:text-sm [&::-webkit-search-cancel-button]:appearance-none"
              />
              {searchingRemote ? (
                <Loader2
                  aria-hidden="true"
                  className="absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground"
                />
              ) : searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Aramayı temizle"
                  className="absolute top-1/2 right-2 flex min-h-8 min-w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : null}
            </div>
            <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">
              {liveStatusMessage}
            </span>
          </search>
        </CardHeader>

        <CardContent>
          {loading ? (
            <div className="space-y-2.5">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="flex items-center gap-3 rounded-2xl border border-black/5 dark:border-white/8 p-3.5"
                >
                  <div className="h-10 w-10 animate-pulse rounded-full bg-muted shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-4 w-36 animate-pulse rounded bg-muted" />
                    <div className="h-3 w-48 animate-pulse rounded bg-muted/70" />
                  </div>
                </div>
              ))}
            </div>
          ) : displayedUsers.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-black/10 dark:border-white/10 py-12 px-4 text-center">
              <Users className="mb-3 h-10 w-10 text-muted-foreground/40" />
              <p className="text-sm font-semibold tracking-tight">
                {searchQuery.trim()
                  ? 'Aramanızla eşleşen üye bulunamadı'
                  : 'Henüz kayıtlı üye bulunmuyor'}
              </p>
              {searchQuery.trim() && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setSearchQuery('')}
                  className="mt-3"
                >
                  Aramayı Temizle
                </Button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto -mx-2 px-2 sm:mx-0 sm:px-0">
              <table className="w-full min-w-[780px] text-sm text-left">
                <caption className="sr-only">Kayıtlı üyeler ve rol yönetimi tablosu</caption>
                <thead className="border-b border-black/5 dark:border-white/8 bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th scope="col" className="p-3 font-semibold">Üye</th>
                    <th scope="col" className="p-3 font-semibold">E-posta</th>
                    <th scope="col" className="p-3 font-semibold">Rol</th>
                    <th scope="col" className="p-3 font-semibold">Katılım</th>
                    <th scope="col" className="p-3 text-right font-semibold">İşlemler</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/5 dark:divide-white/5">
                  {displayedUsers.map((u) => {
                    const normalizedRole = (u.platform_role || 'user').toLowerCase();
                    const isTargetSuperAdmin = normalizedRole === 'super_admin';
                    const cannotModify = isTargetSuperAdmin && !isSuperAdmin;
                    const avatarSrc = u.avatar_url || u.avatar || null;
                    const displayName = u.name?.trim() || 'İsimsiz';

                    return (
                      <tr key={u.id} className="transition-colors hover:bg-muted/35">
                        <td className="p-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Avatar className="h-9 w-9 shrink-0 ring-1 ring-black/8 dark:ring-white/10">
                              {avatarSrc && (
                                <AvatarImage
                                  src={avatarSrc}
                                  alt={displayName}
                                  className="object-cover"
                                />
                              )}
                              <AvatarFallback className="bg-primary/12 text-xs font-bold text-primary">
                                {getInitials(u.name, u.email)}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 font-semibold tracking-tight text-foreground">
                                <span className="truncate max-w-[150px]">{displayName}</span>
                                <VerifiedBadge
                                  isVerified={u.is_verified}
                                  platformRole={u.platform_role}
                                  size="xs"
                                />
                                {isTargetSuperAdmin && (
                                  <span title="Süper Yönetici">
                                    <Sparkles className="h-3.5 w-3.5 shrink-0 text-purple-600" />
                                  </span>
                                )}
                              </div>
                              {(u.university || u.major) && (
                                <p className="truncate max-w-[190px] text-[11px] text-muted-foreground">
                                  {[u.university, u.major].filter(Boolean).join(' · ')}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="p-3">
                          <span className="block truncate max-w-[200px] text-xs text-muted-foreground">
                            {u.email || '—'}
                          </span>
                        </td>

                        <td className="p-3">{renderRoleBadge(u.platform_role)}</td>

                        <td className="p-3 text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                          {formatDateTr(u.created_at)}
                        </td>

                        <td className="p-3 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setCopiedField(null);
                                setInspectedUser(u);
                              }}
                              className="gap-1.5 shrink-0"
                            >
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>
                                İncele
                                <span className="sr-only"> ({displayName})</span>
                              </span>
                            </Button>

                            {canManageUsers && !cannotModify && (
                              <Button
                                type="button"
                                variant={u.is_verified ? 'secondary' : 'outline'}
                                size="sm"
                                disabled={actionLoadingId === u.id}
                                onClick={() => void handleVerifiedButtonToggle(u.id, !Boolean(u.is_verified))}
                                aria-label={
                                  u.is_verified
                                    ? `${displayName} mavi tikini kaldır`
                                    : `${displayName} kullanıcısına mavi tik ver`
                                }
                                title={u.is_verified ? 'Mavi Tiki Kaldır' : 'Mavi Tik Ver'}
                                className={`gap-1 shrink-0 ${
                                  u.is_verified
                                    ? 'border border-sky-500/30 bg-sky-500/15 text-sky-700 hover:bg-sky-500/25 dark:text-sky-300'
                                    : 'text-muted-foreground hover:text-sky-600'
                                }`}
                              >
                                <BadgeCheck className="h-3.5 w-3.5 text-sky-500" aria-hidden="true" />
                                <span className="hidden xl:inline">
                                  {u.is_verified ? 'Onaylı' : 'Tik Ver'}
                                </span>
                              </Button>
                            )}

                            {!canManageUsers ? null : cannotModify ? (
                              <span className="inline-flex items-center gap-1 text-xs font-medium italic text-muted-foreground whitespace-nowrap">
                                <ShieldAlert className="h-3.5 w-3.5" />
                                Kilitli
                              </span>
                            ) : (
                              <Select
                                disabled={actionLoadingId === u.id}
                                value={
                                  normalizedRole === 'super_admin'
                                    ? 'super_admin'
                                    : normalizedRole === 'admin'
                                      ? 'admin'
                                      : normalizedRole === 'moderator'
                                        ? 'moderator'
                                        : normalizedRole === 'viewer'
                                          ? 'viewer'
                                          : 'user'
                                }
                                onValueChange={(val) => void handleRoleSelectChange(u.id || '', val || 'user')}
                              >
                                <SelectTrigger className="w-[155px] rounded-xl">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {isSuperAdmin && (
                                    <SelectItem value="super_admin">Süper Yönetici</SelectItem>
                                  )}
                                  <SelectItem value="admin">Yönetici (Admin)</SelectItem>
                                  <SelectItem value="moderator">Moderatör</SelectItem>
                                  <SelectItem value="user">Standart Kullanıcı</SelectItem>
                                  {normalizedRole === 'viewer' && (
                                    <SelectItem value="viewer">İzleyici (Viewer)</SelectItem>
                                  )}
                                </SelectContent>
                              </Select>
                            )}

                            {isSuperAdmin && (
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                className="text-destructive hover:bg-destructive/10 hover:text-destructive shrink-0"
                                disabled={u.id === currentProfileId || actionLoadingId === u.id}
                                onClick={() => onDeleteUser(u)}
                                aria-label={
                                  u.id === currentProfileId
                                    ? 'Kendi hesabınızı silemezsiniz'
                                    : `${displayName} kullanıcısını sil`
                                }
                                title={
                                  u.id === currentProfileId
                                    ? 'Kendi hesabınızı silemezsiniz'
                                    : 'Kullanıcıyı Sil'
                                }
                              >
                                {actionLoadingId === u.id ? (
                                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                                ) : (
                                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                                )}
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 3. Üye Detay İnceleme (Mobilde Vaul Drawer, Masaüstünde Dialog) */}
      {isMobile ? (
        <Drawer
          open={Boolean(activeInspectedUser)}
          onOpenChange={(open) => {
            if (!open) setInspectedUser(null);
          }}
        >
          <DrawerContent>
            <DrawerHeader>
              <DrawerTitle>Üye Detayları</DrawerTitle>
              <DrawerDescription>
                Kayıtlı kullanıcı profil bilgileri ve platform durumu.
              </DrawerDescription>
            </DrawerHeader>
            {activeInspectedUser && renderInspectBody(activeInspectedUser)}
            <DrawerFooter className="px-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => setInspectedUser(null)}
                className="w-full min-h-11"
              >
                Kapat
              </Button>
            </DrawerFooter>
          </DrawerContent>
        </Drawer>
      ) : (
        <Dialog
          open={Boolean(activeInspectedUser)}
          onOpenChange={(open) => {
            if (!open) setInspectedUser(null);
          }}
        >
          <DialogContent className="rounded-2xl border-black/5 dark:border-white/10 sm:max-w-xl">
            <DialogHeader>
              <DialogTitle className="tracking-tight">Üye Detayları</DialogTitle>
              <DialogDescription>
                Kayıtlı kullanıcı profil bilgileri ve platform durumu.
              </DialogDescription>
            </DialogHeader>
            {activeInspectedUser && renderInspectBody(activeInspectedUser)}
            <DialogFooter className="sm:-mx-6 sm:-mb-6">
              <Button type="button" variant="outline" onClick={() => setInspectedUser(null)}>
                Kapat
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
