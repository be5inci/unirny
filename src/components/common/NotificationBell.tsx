"use client";

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, MessageCircle, UserPlus } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button, buttonVariants } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { createClient } from '@/utils/supabase/client';
import { toast } from 'sonner';

interface NotificationRow {
  id: string;
  type?: string | null;
  message: string;
  related_entity_id?: string | null;
  is_read: boolean;
  created_at: string;
}

function getNotificationHref(notification: NotificationRow): string | null {
  if (notification.type === 'follow') {
    return notification.related_entity_id
      ? `/users/${encodeURIComponent(notification.related_entity_id)}`
      : null;
  }

  if (notification.type === 'message') {
    return notification.related_entity_id
      ? `/messages?user=${encodeURIComponent(notification.related_entity_id)}`
      : '/messages';
  }

  if (notification.type === 'mentorship_accepted' && notification.related_entity_id) {
    return `/mentorship/session/${encodeURIComponent(notification.related_entity_id)}`;
  }

  if (notification.type === 'new_mentorship_request') {
    return '/mentorship';
  }

  return null;
}

function renderNotificationIcon(type?: string | null) {
  if (type === 'follow') {
    return (
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary">
        <UserPlus className="h-4 w-4" aria-hidden="true" />
      </div>
    );
  }

  if (type === 'message') {
    return (
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-500/12 text-sky-600 dark:text-sky-400">
        <MessageCircle className="h-4 w-4" aria-hidden="true" />
      </div>
    );
  }

  return (
    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
      <Bell className="h-4 w-4" aria-hidden="true" />
    </div>
  );
}

export default function NotificationBell({ userId: initialUserId }: { userId?: string }) {
  const router = useRouter();
  const [notifications, setNotifications] = useState<NotificationRow[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [resolvedUserId, setResolvedUserId] = useState<string | null>(initialUserId ?? null);
  const supabase = useMemo(() => createClient(), []);

  useEffect(() => {
    let active = true;
    let channel: any;

    async function loadNotifications() {
      let uid = initialUserId;
      if (!uid) {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        uid = user?.id;
      }
      if (!uid || !active) return;
      setResolvedUserId(uid);

      const { data } = await supabase
        .from('notifications')
        .select('id, type, message, related_entity_id, is_read, created_at')
        .eq('user_id', uid)
        .order('created_at', { ascending: false })
        .limit(20);

      if (data && active) {
        const typed = data as NotificationRow[];
        setNotifications(typed);
        setUnreadCount(typed.filter((n) => !n.is_read).length);
      }

      if (!active) return;

      // Realtime Subscribe
      channel = supabase
        .channel(`realtime-notifications-${uid}`)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'notifications',
            filter: `user_id=eq.${uid}`,
          },
          (payload) => {
            const newNotif = payload.new as NotificationRow;
            setNotifications((prev) => {
              if (prev.some((n) => n.id === newNotif.id)) return prev;
              return [newNotif, ...prev];
            });
            setUnreadCount((prev) => prev + 1);
            toast.info(`Yeni bildirim: ${newNotif.message}`);
          }
        )
        .subscribe();
    }

    loadNotifications();

    return () => {
      active = false;
      if (channel) {
        supabase.removeChannel(channel);
      }
    };
  }, [initialUserId, supabase]);

  async function markAsRead(id: string) {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    setUnreadCount((prev) => Math.max(0, prev - 1));
    await supabase.from('notifications').update({ is_read: true }).eq('id', id);
  }

  async function markAllAsRead() {
    let uid = resolvedUserId;
    if (!uid) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      uid = user?.id ?? null;
    }
    if (!uid) return;
    const { error } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', uid)
      .eq('is_read', false);
    if (!error) {
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
    }
  }

  function handleNotificationClick(notification: NotificationRow) {
    if (!notification.is_read) {
      void markAsRead(notification.id);
    }

    const href = getNotificationHref(notification);
    if (href) {
      router.push(href);
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Bildirimler"
        className={buttonVariants({ variant: 'ghost', size: 'icon', className: 'relative' })}
      >
        <Bell className="h-5 w-5" aria-hidden="true" />
        {unreadCount > 0 && (
          <Badge
            variant="destructive"
            className="absolute -top-1 -right-1 h-5 min-w-5 flex items-center justify-center px-1 rounded-full text-[10px] tabular-nums"
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </Badge>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 sm:w-96 max-w-[calc(100vw-1rem)] rounded-2xl p-0 overflow-hidden">
        <div className="flex justify-between items-center px-4 py-3 border-b border-black/5 dark:border-white/8">
          <span className="font-semibold text-sm tracking-tight">Bildirimler</span>
          {unreadCount > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={markAllAsRead}
              className="text-xs h-auto p-0 text-primary hover:bg-transparent hover:underline"
            >
              Tümünü Okundu İşaretle
            </Button>
          )}
        </div>
        <div className="max-h-[340px] overflow-y-auto divide-y divide-black/5 dark:divide-white/5">
          {notifications.length === 0 ? (
            <div className="p-6 text-center text-sm text-muted-foreground">
              Henüz bildiriminiz yok.
            </div>
          ) : (
            notifications.map((n) => (
              <DropdownMenuItem
                key={n.id}
                className={`flex items-start gap-3 rounded-none p-3 cursor-pointer ${
                  n.is_read ? 'opacity-70' : 'bg-primary/[0.06] dark:bg-primary/[0.12]'
                }`}
                onClick={() => handleNotificationClick(n)}
              >
                {renderNotificationIcon(n.type)}
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm leading-snug text-foreground break-words">
                      {n.message}
                    </p>
                    {!n.is_read && (
                      <span
                        className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary"
                        aria-label="Okunmadı"
                      />
                    )}
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-1 tabular-nums">
                    {new Date(n.created_at).toLocaleString('tr-TR')}
                  </p>
                </div>
              </DropdownMenuItem>
            ))
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
