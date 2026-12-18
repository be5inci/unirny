export type PollType = 'poll' | 'giveaway';

export type PollOption = {
  id: string;
  label: string;
};

export type PollGiveaway = {
  id: string;
  type: PollType;
  title: string;
  description?: string | null;
  options?: PollOption[] | string[] | null;
  button_text?: string | null;
  ends_at?: string | null;
  is_active: boolean;
  winner_count?: number | null;
  winner_ids?: string[] | null;
  winner_user_id?: string | null;
  created_by?: string | null;
  created_at: string;
};

export type PollEntry = {
  id?: string;
  poll_id: string;
  user_id: string;
  selected_option?: string | null;
  created_at?: string;
};

export type PollUserProfile = {
  id: string;
  name?: string | null;
  email?: string | null;
  university?: string | null;
  major?: string | null;
  avatar_url?: string | null;
  avatar?: string | null;
};

export function parsePollOptions(raw: unknown): PollOption[] {
  let parsed = raw;
  if (typeof raw === 'string') {
    try {
      parsed = JSON.parse(raw);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(parsed)) return [];

  return parsed
    .map((item, idx) => {
      if (typeof item === 'string') {
        const trimmed = item.trim();
        return trimmed ? { id: `opt-${idx + 1}`, label: trimmed } : null;
      }
      if (item && typeof item === 'object') {
        const obj = item as Record<string, unknown>;
        const label = typeof obj.label === 'string' ? obj.label.trim() : typeof obj.text === 'string' ? obj.text.trim() : '';
        const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : `opt-${idx + 1}`;
        return label ? { id, label } : null;
      }
      return null;
    })
    .filter((opt): opt is PollOption => opt !== null);
}

export function isPollExpired(endsAt?: string | null): boolean {
  if (!endsAt) return false;
  const time = new Date(endsAt).getTime();
  if (Number.isNaN(time)) return false;
  return time < Date.now();
}

export function escapeCsvCell(value: string | number | null | undefined): string {
  const str = String(value ?? '');
  if (/[",\n\r;]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function getGiveawayWinnerCount(item: Pick<PollGiveaway, 'winner_count'>): number {
  const raw = Number(item.winner_count);
  if (!Number.isFinite(raw) || raw < 1) return 1;
  return Math.floor(raw);
}

export function getGiveawayWinnerIds(
  item: Pick<PollGiveaway, 'winner_ids' | 'winner_user_id'>
): string[] {
  if (Array.isArray(item.winner_ids) && item.winner_ids.length > 0) {
    return Array.from(
      new Set(item.winner_ids.filter((id): id is string => typeof id === 'string' && id.trim().length > 0))
    );
  }
  if (typeof item.winner_user_id === 'string' && item.winner_user_id.trim().length > 0) {
    return [item.winner_user_id];
  }
  return [];
}

/**
 * Katılımcılar arasından Fisher-Yates karıştırmasıyla tekrarsız N kazanan seçer.
 */
export function pickUniqueRandomWinners(participantIds: string[], targetCount: number): string[] {
  const uniqueIds = Array.from(
    new Set(participantIds.filter((id): id is string => typeof id === 'string' && id.trim().length > 0))
  );
  const count = Math.min(Math.max(1, Math.floor(targetCount) || 1), uniqueIds.length);
  const pool = [...uniqueIds];

  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  return pool.slice(0, count);
}
