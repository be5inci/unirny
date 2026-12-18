export const ADMIN_PLATFORM_ROLES = ['admin', 'super_admin', 'founder', 'kurucu'] as const;
export const STAFF_PLATFORM_ROLES = [
  'admin',
  'super_admin',
  'founder',
  'kurucu',
  'moderator',
] as const;

export function normalizePlatformRole(role?: string | null): string {
  return (role || '').trim().toLowerCase();
}

export function isAdminPlatformRole(role?: string | null): boolean {
  const normalized = normalizePlatformRole(role);
  return (ADMIN_PLATFORM_ROLES as readonly string[]).includes(normalized);
}

export function isStaffPlatformRole(role?: string | null): boolean {
  const normalized = normalizePlatformRole(role);
  return (STAFF_PLATFORM_ROLES as readonly string[]).includes(normalized);
}

export function isModeratorPlatformRole(role?: string | null): boolean {
  return normalizePlatformRole(role) === 'moderator';
}

export function isAccountVerified(
  isVerified?: boolean | null,
  platformRole?: string | null
): boolean {
  return Boolean(isVerified) || isStaffPlatformRole(platformRole);
}

export type ReportTargetType = 'post' | 'forum_thread' | 'forum_reply' | 'user' | 'other';

export type ReportStatus = 'pending' | 'reviewed' | 'resolved' | 'dismissed';

export interface ReportReasonOption {
  value: string;
  label: string;
  description: string;
}

export const REPORT_REASONS: ReportReasonOption[] = [
  {
    value: 'Spam / Reklam',
    label: 'Spam / Reklam',
    description: 'İstenmeyen tanıtım, tekrarlayan veya alakasız paylaşım.',
  },
  {
    value: 'Hakaret / Nefret Söylemi',
    label: 'Hakaret / Nefret Söylemi',
    description: 'Kişiye yönelik hakaret, taciz, tehdit veya ayrımcı ifade.',
  },
  {
    value: 'Uygunsuz İçerik',
    label: 'Uygunsuz İçerik',
    description: 'Topluluk kurallarına aykırı, müstehcen veya zararlı içerik.',
  },
  {
    value: 'Yanıltıcı Bilgi',
    label: 'Yanıltıcı Bilgi',
    description: 'Dolandırıcılık, sahte duyuru veya kasıtlı yanlış bilgilendirme.',
  },
  {
    value: 'Diğer',
    label: 'Diğer',
    description: 'Yukarıdaki kategorilere girmeyen başka bir kural ihlali.',
  },
];

export const REPORT_TARGET_LABELS: Record<ReportTargetType, string> = {
  post: 'Akış Gönderisi',
  forum_thread: 'Forum Konusu',
  forum_reply: 'Forum Yanıtı',
  user: 'Kullanıcı Profili',
  other: 'Diğer',
};

export const REPORT_STATUS_META: Record<
  ReportStatus,
  { label: string; badgeClass: string }
> = {
  pending: {
    label: 'Bekliyor',
    badgeClass:
      'border-amber-500/30 bg-amber-500/15 text-amber-700 dark:text-amber-300',
  },
  reviewed: {
    label: 'İncelendi',
    badgeClass:
      'border-sky-500/30 bg-sky-500/15 text-sky-700 dark:text-sky-300',
  },
  resolved: {
    label: 'Çözüldü',
    badgeClass:
      'border-emerald-500/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  },
  dismissed: {
    label: 'Reddedildi',
    badgeClass:
      'border-black/10 dark:border-white/10 bg-muted text-muted-foreground',
  },
};

export interface ReportRow {
  id: string;
  reporter_id: string;
  target_type: ReportTargetType;
  target_id: string;
  reason: string;
  details: string | null;
  status: ReportStatus;
  admin_note: string | null;
  resolved_by: string | null;
  created_at: string;
  updated_at: string;
}
