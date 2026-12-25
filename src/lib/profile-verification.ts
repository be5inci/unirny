import { isAccountVerified } from '@/lib/reports';

export const PROFILE_VERIFICATION_REASON = 'Profil Onayı Talebi';
export const PROFILE_VERIFICATION_DETAILS =
  'Kullanıcı 2. el pazar / buluşma için profil onayı talep etti.';

export function hasApprovedProfile(profile?: {
  is_verified?: boolean | null;
  platform_role?: string | null;
} | null): boolean {
  if (!profile) return false;
  return isAccountVerified(profile.is_verified, profile.platform_role);
}
