export interface Forum {
  id: string;
  name: string;
  slug?: string | null;
  description?: string | null;
  creator_id?: string | null;
  created_at: string;
}

export interface ForumAuthorProfile {
  id: string;
  name?: string | null;
  avatar_url?: string | null;
  university?: string | null;
  department?: string | null;
  platform_role?: string | null;
  is_verified?: boolean | null;
}

export interface ForumThread {
  id: string;
  forum_id: string;
  author_id: string | null;
  title: string;
  content: string;
  media_url?: string | null;
  file_url?: string | null;
  file_name?: string | null;
  is_anonymous: boolean;
  is_pinned: boolean;
  is_locked: boolean;
  created_at: string;
  updated_at?: string | null;
  forum?: Forum | null;
  author?: ForumAuthorProfile | null;
  likes_count?: number;
  replies_count?: number;
  is_liked?: boolean;
  is_bookmarked?: boolean;
}

export interface ForumReply {
  id: string;
  thread_id: string;
  author_id: string | null;
  parent_id: string | null;
  content: string;
  media_url?: string | null;
  file_url?: string | null;
  file_name?: string | null;
  is_anonymous: boolean;
  created_at: string;
  author?: ForumAuthorProfile | null;
  children?: ForumReply[];
}

export function slugifyForumName(input: string): string {
  const turkishMap: Record<string, string> = {
    ç: 'c',
    Ç: 'c',
    ğ: 'g',
    Ğ: 'g',
    ı: 'i',
    İ: 'i',
    ö: 'o',
    Ö: 'o',
    ş: 's',
    Ş: 's',
    ü: 'u',
    Ü: 'u',
  };

  const base = input
    .split('')
    .map((ch) => turkishMap[ch] ?? ch)
    .join('')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

  return base || `forum-${Date.now().toString(36)}`;
}

export function sanitizeStorageFileName(fileName: string): string {
  const parts = fileName.split('.');
  const ext = parts.length > 1 ? parts.pop() : '';
  const nameOnly = parts.join('.');
  const safeBase = slugifyForumName(nameOnly).slice(0, 60) || 'dosya';
  const safeExt = (ext || '').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
  return safeExt ? `${safeBase}.${safeExt}` : safeBase;
}

export function getFileNameFromUrl(url?: string | null, explicitName?: string | null): string {
  if (explicitName?.trim()) return explicitName.trim();
  if (!url) return 'Ek Dosya';
  try {
    const pathname = new URL(url).pathname;
    const rawSegment = pathname.split('/').pop() || 'Ek Dosya';
    const decoded = decodeURIComponent(rawSegment);
    // Önek timestamp (örn. 1712345678901-dosya.pdf) varsa temizle
    return decoded.replace(/^\d{10,}-/, '') || decoded;
  } catch {
    return 'Ek Dosya';
  }
}

export function formatRelativeTime(dateString?: string | null): string {
  if (!dateString) return '';
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return '';

  const diffSeconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSeconds < 60) return 'Az önce';
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes} dk önce`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours} saat önce`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Dün';
  if (diffDays < 7) return `${diffDays} gün önce`;

  return date.toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatFullDateTime(dateString?: string | null): string {
  if (!dateString) return '';
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return '';

  return date.toLocaleString('tr-TR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function buildReplyTree(flatReplies: ForumReply[]): ForumReply[] {
  const byId = new Map<string, ForumReply>();
  const roots: ForumReply[] = [];

  for (const reply of flatReplies) {
    byId.set(reply.id, { ...reply, children: [] });
  }

  for (const reply of flatReplies) {
    const node = byId.get(reply.id)!;
    if (reply.parent_id && byId.has(reply.parent_id)) {
      byId.get(reply.parent_id)!.children!.push(node);
    } else {
      roots.push(node);
    }
  }

  return roots;
}
