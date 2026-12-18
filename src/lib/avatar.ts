export const AVATAR_UPDATED_EVENT = 'unirny:avatar-updated';

export function emitAvatarUpdated(avatarUrl: string | null) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<{ avatarUrl: string | null }>(AVATAR_UPDATED_EVENT, {
      detail: { avatarUrl },
    })
  );
}

export function getInitials(name?: string | null, email?: string | null): string {
  const cleanedName = (name || '').trim();
  if (cleanedName) {
    const parts = cleanedName.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toLocaleUpperCase('tr-TR');
    }
    return cleanedName.slice(0, 2).toLocaleUpperCase('tr-TR');
  }

  const cleanedEmail = (email || '').trim();
  if (cleanedEmail) {
    return cleanedEmail.slice(0, 1).toLocaleUpperCase('tr-TR');
  }

  return 'U';
}

export function extractAvatarStoragePath(publicUrl?: string | null): string | null {
  if (!publicUrl) return null;
  const marker = '/storage/v1/object/public/avatars/';
  const idx = publicUrl.indexOf(marker);
  if (idx === -1) return null;
  const rawPath = publicUrl.slice(idx + marker.length).split('?')[0];
  try {
    return decodeURIComponent(rawPath);
  } catch {
    return rawPath;
  }
}
