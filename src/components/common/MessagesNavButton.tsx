'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { MessageCircle } from 'lucide-react';
import { createClient } from '@/utils/supabase/client';
import { UNREAD_DM_UPDATED_EVENT } from '@/lib/social';

export function MessagesNavButton({ userId }: { userId: string }) {
  const pathname = usePathname();
  const supabase = useMemo(() => createClient(), []);
  const [unreadCount, setUnreadCount] = useState(0);

  const fetchUnread = useCallback(async () => {
    const { count } = await supabase
      .from('direct_messages')
      .select('id', { count: 'exact', head: true })
      .eq('receiver_id', userId)
      .eq('is_read', false);

    setUnreadCount(count ?? 0);
  }, [supabase, userId]);

  useEffect(() => {
    void fetchUnread();

    const channel = supabase
      .channel(`nav-unread-dm-${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'direct_messages',
          filter: `receiver_id=eq.${userId}`,
        },
        () => {
          void fetchUnread();
        }
      )
      .subscribe();

    const onUpdated = () => {
      void fetchUnread();
    };
    window.addEventListener(UNREAD_DM_UPDATED_EVENT, onUpdated);

    return () => {
      void supabase.removeChannel(channel);
      window.removeEventListener(UNREAD_DM_UPDATED_EVENT, onUpdated);
    };
  }, [supabase, userId, fetchUnread]);

  const isActive = pathname === '/messages' || pathname.startsWith('/messages/');

  return (
    <Link
      href="/messages"
      prefetch={true}
      aria-label={unreadCount > 0 ? `Mesajlar (${unreadCount} okunmamış)` : 'Mesajlar'}
      title="Mesajlar"
      className={`relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-all duration-150 hover:bg-muted active:scale-[0.95] ${
        isActive ? 'bg-primary/12 text-primary' : 'text-muted-foreground hover:text-foreground'
      }`}
    >
      <MessageCircle className="h-[18px] w-[18px]" />
      {unreadCount > 0 && (
        <span className="absolute top-1.5 right-1.5 h-2.5 w-2.5 rounded-full bg-rose-500 ring-2 ring-background" />
      )}
    </Link>
  );
}
