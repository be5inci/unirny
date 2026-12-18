export const UNREAD_DM_UPDATED_EVENT = 'unirny:unread-dm-updated';

export function emitUnreadDmUpdated() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(UNREAD_DM_UPDATED_EVENT));
}

export interface DirectMessage {
  id: string;
  sender_id: string;
  receiver_id: string;
  content: string;
  is_read: boolean;
  created_at: string;
}

export interface PublicUserProfile {
  id: string;
  name?: string | null;
  avatar_url?: string | null;
  avatar?: string | null;
  university?: string | null;
  faculty?: string | null;
  major?: string | null;
  class_level?: string | null;
  city?: string | null;
  karma_score?: number | null;
  interests?: string[] | null;
  platform_role?: string | null;
  is_verified?: boolean | null;
  created_at?: string | null;
}
