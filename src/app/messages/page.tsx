'use client';

import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Check,
  CheckCheck,
  Loader2,
  MessageCircle,
  Search,
  Send,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { createClient } from '@/utils/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { getInitials } from '@/lib/avatar';
import { VerifiedBadge } from '@/components/common/VerifiedBadge';
import { triggerHaptic } from '@/lib/confetti';
import { formatFullDateTime, formatRelativeTime } from '@/lib/forum';
import {
  emitUnreadDmUpdated,
  type DirectMessage,
  type PublicUserProfile,
} from '@/lib/social';

function formatMessageClock(dateString: string): string {
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
}

function MessagesSkeleton() {
  return (
    <div className="container mx-auto max-w-6xl px-4 py-6">
      <div className="grid h-[calc(100dvh-10rem)] grid-cols-1 overflow-hidden rounded-2xl border border-black/5 dark:border-white/8 bg-card md:grid-cols-12">
        <div className="border-r border-black/5 dark:border-white/8 p-4 space-y-3 md:col-span-4">
          <div className="h-6 w-28 animate-pulse rounded bg-muted" />
          <div className="h-10 w-full animate-pulse rounded-xl bg-muted/60" />
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="flex items-center gap-3 py-1.5">
              <div className="h-11 w-11 animate-pulse rounded-full bg-muted" />
              <div className="flex-1 space-y-1.5">
                <div className="h-3.5 w-28 animate-pulse rounded bg-muted" />
                <div className="h-3 w-40 animate-pulse rounded bg-muted/70" />
              </div>
            </div>
          ))}
        </div>
        <div className="hidden md:flex md:col-span-8 flex-col justify-between p-6">
          <div className="h-10 w-48 animate-pulse rounded-xl bg-muted/60" />
          <div className="h-12 w-full animate-pulse rounded-2xl bg-muted/50" />
        </div>
      </div>
    </div>
  );
}

function MessagesPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialUserParam = searchParams.get('user');
  const supabase = useMemo(() => createClient(), []);

  const [loading, setLoading] = useState(true);
  const [myUserId, setMyUserId] = useState<string | null>(null);
  const [contacts, setContacts] = useState<PublicUserProfile[]>([]);
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [activeUserId, setActiveUserId] = useState<string | null>(initialUserParam);
  const [searchQuery, setSearchQuery] = useState('');

  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const activeUserIdRef = useRef<string | null>(activeUserId);

  useEffect(() => {
    activeUserIdRef.current = activeUserId;
  }, [activeUserId]);

  const markConversationRead = useCallback(
    async (senderId: string, receiverId: string) => {
      setMessages((prev) =>
        prev.map((m) =>
          m.sender_id === senderId && m.receiver_id === receiverId && !m.is_read
            ? { ...m, is_read: true }
            : m
        )
      );

      await supabase
        .from('direct_messages')
        .update({ is_read: true })
        .eq('sender_id', senderId)
        .eq('receiver_id', receiverId)
        .eq('is_read', false);

      emitUnreadDmUpdated();
    },
    [supabase]
  );

  useEffect(() => {
    let active = true;

    async function loadMessagesWorkspace() {
      setLoading(true);
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        const uid = session?.user?.id ?? null;

        if (!active) return;
        if (!uid) {
          toast.info('Mesajlarınızı görmek için giriş yapmalısınız.');
          router.replace('/login');
          return;
        }

        setMyUserId(uid);

        const [followingRes, followersRes, dmRes] = await Promise.all([
          supabase.from('follows').select('following_id').eq('follower_id', uid),
          supabase.from('follows').select('follower_id').eq('following_id', uid),
          supabase
            .from('direct_messages')
            .select('id, sender_id, receiver_id, content, is_read, created_at')
            .or(`sender_id.eq.${uid},receiver_id.eq.${uid}`)
            .order('created_at', { ascending: true }),
        ]);

        if (!active) return;

        const followingSet = new Set(
          (followingRes.data || []).map((row) => row.following_id as string)
        );
        const mutualIds = Array.from(
          new Set(
            (followersRes.data || [])
              .map((row) => row.follower_id as string)
              .filter((id) => followingSet.has(id) && id !== uid)
          )
        );

        let mutualProfiles: PublicUserProfile[] = [];
        if (mutualIds.length > 0) {
          const { data: profilesData } = await supabase
            .from('profiles')
            .select('id, name, avatar_url, avatar, university, faculty, major, platform_role, is_verified')
            .in('id', mutualIds);
          mutualProfiles = (profilesData || []) as PublicUserProfile[];
        }

        if (!active) return;

        const fetchedMessages = (dmRes.data || []) as DirectMessage[];
        setContacts(mutualProfiles);
        setMessages(fetchedMessages);

        if (initialUserParam) {
          if (mutualIds.includes(initialUserParam)) {
            setActiveUserId(initialUserParam);
          } else {
            toast.info('Bu kullanıcıyla mesajlaşmak için karşılıklı takipleşmelisiniz.');
            setActiveUserId(null);
          }
        }
      } catch (err) {
        console.error('Messages load error:', err);
        toast.error('Mesajlar yüklenirken bir hata oluştu.');
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadMessagesWorkspace();
    return () => {
      active = false;
    };
  }, [supabase, router, initialUserParam]);

  // Supabase Realtime: Gelen / gönderilen direct_messages anlık dinleme
  useEffect(() => {
    if (!myUserId) return;

    const channel = supabase
      .channel(`dm-realtime-${myUserId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'direct_messages',
          filter: `receiver_id=eq.${myUserId}`,
        },
        (payload) => {
          const incoming = payload.new as DirectMessage;
          setMessages((prev) => {
            if (prev.some((m) => m.id === incoming.id)) return prev;
            return [...prev, incoming];
          });

          if (activeUserIdRef.current === incoming.sender_id) {
            void markConversationRead(incoming.sender_id, myUserId);
          } else {
            emitUnreadDmUpdated();
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'direct_messages',
          filter: `sender_id=eq.${myUserId}`,
        },
        (payload) => {
          const outgoing = payload.new as DirectMessage;
          setMessages((prev) => {
            if (prev.some((m) => m.id === outgoing.id)) return prev;
            return [...prev, outgoing];
          });
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'direct_messages',
          filter: `sender_id=eq.${myUserId}`,
        },
        (payload) => {
          const updated = payload.new as DirectMessage;
          setMessages((prev) =>
            prev.map((m) => (m.id === updated.id ? { ...m, is_read: updated.is_read } : m))
          );
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [supabase, myUserId, markConversationRead]);

  // Aktif sohbet seçildiğinde okunmamış gelen mesajları okundu yap
  useEffect(() => {
    if (!myUserId || !activeUserId) return;
    const hasUnread = messages.some(
      (m) => m.sender_id === activeUserId && m.receiver_id === myUserId && !m.is_read
    );
    if (hasUnread) {
      void markConversationRead(activeUserId, myUserId);
    }
  }, [myUserId, activeUserId, messages, markConversationRead]);

  const activeContact = useMemo(
    () => contacts.find((c) => c.id === activeUserId) ?? null,
    [contacts, activeUserId]
  );

  const activeConversationMessages = useMemo(() => {
    if (!myUserId || !activeUserId) return [];
    return messages.filter(
      (m) =>
        (m.sender_id === myUserId && m.receiver_id === activeUserId) ||
        (m.sender_id === activeUserId && m.receiver_id === myUserId)
    );
  }, [messages, myUserId, activeUserId]);

  // Mesaj geldiğinde veya sohbet değiştiğinde otomatik aşağı kaydır
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeConversationMessages.length, activeUserId]);

  const enrichedContacts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return contacts
      .map((contact) => {
        const convo = messages.filter(
          (m) =>
            (m.sender_id === myUserId && m.receiver_id === contact.id) ||
            (m.sender_id === contact.id && m.receiver_id === myUserId)
        );
        const lastMessage = convo.length > 0 ? convo[convo.length - 1] : null;
        const unreadCount = convo.filter(
          (m) => m.sender_id === contact.id && m.receiver_id === myUserId && !m.is_read
        ).length;

        return { contact, lastMessage, unreadCount };
      })
      .filter(({ contact }) => {
        if (!q) return true;
        return (
          (contact.name || '').toLowerCase().includes(q) ||
          (contact.university || '').toLowerCase().includes(q) ||
          (contact.major || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const timeA = a.lastMessage ? new Date(a.lastMessage.created_at).getTime() : 0;
        const timeB = b.lastMessage ? new Date(b.lastMessage.created_at).getTime() : 0;
        if (timeB !== timeA) return timeB - timeA;
        return (a.contact.name || '').localeCompare(b.contact.name || '', 'tr-TR');
      });
  }, [contacts, messages, myUserId, searchQuery]);

  const handleSendMessage = async () => {
    if (!myUserId || !activeContact || sending) return;
    const trimmed = draft.trim();
    if (!trimmed) return;

    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const optimisticMsg: DirectMessage = {
      id: tempId,
      sender_id: myUserId,
      receiver_id: activeContact.id,
      content: trimmed,
      is_read: false,
      created_at: new Date().toISOString(),
    };

    setSending(true);
    setDraft('');
    setMessages((prev) => [...prev, optimisticMsg]);
    triggerHaptic(8);

    try {
      const { data, error } = await supabase
        .from('direct_messages')
        .insert({
          sender_id: myUserId,
          receiver_id: activeContact.id,
          content: trimmed,
        })
        .select('id, sender_id, receiver_id, content, is_read, created_at')
        .single();

      if (error || !data) {
        setMessages((prev) => prev.filter((m) => m.id !== tempId));
        setDraft(trimmed);
        toast.error(
          error?.message?.toLowerCase().includes('row-level security')
            ? 'Mesaj atmak için karşılıklı takipleşmelisiniz.'
            : error?.message || 'Mesaj gönderilemedi.'
        );
        return;
      }

      const inserted = data as DirectMessage;
      setMessages((prev) => {
        // Realtime daha önce eklediyse temp kaydı temizle, yoksa temp'i gerçek kayıtla değiştir
        const alreadyExists = prev.some((m) => m.id === inserted.id);
        if (alreadyExists) {
          return prev.filter((m) => m.id !== tempId);
        }
        return prev.map((m) => (m.id === tempId ? inserted : m));
      });
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSendMessage();
    }
  };

  if (loading) {
    return <MessagesSkeleton />;
  }

  return (
    <div className="container mx-auto max-w-6xl px-3 py-4 sm:px-4 sm:py-6">
      <div className="grid h-[calc(100dvh-10.5rem)] min-h-[480px] grid-cols-1 overflow-hidden rounded-2xl border border-black/5 dark:border-white/8 bg-card shadow-[0_1px_4px_rgba(0,0,0,0.04)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_2px_10px_rgba(0,0,0,0.3)] md:h-[calc(100dvh-7.5rem)] md:grid-cols-12">
        {/* Sol Panel: Karşılıklı Takipleşilen Kişiler */}
        <aside
          className={`flex flex-col border-r border-black/5 dark:border-white/8 md:col-span-4 lg:col-span-4 ${
            activeContact ? 'hidden md:flex' : 'flex'
          }`}
        >
          <div className="border-b border-black/5 dark:border-white/8 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h1 className="text-lg font-bold tracking-tight">Mesajlar</h1>
              <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold tabular-nums text-muted-foreground">
                {contacts.length} kişi
              </span>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Kişi ara..."
                className="h-9 rounded-xl pl-9 text-base sm:text-sm"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-black/5 dark:divide-white/5">
            {enrichedContacts.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center px-6 py-12 text-center">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                  <Users className="h-5 w-5" />
                </div>
                <p className="text-sm font-semibold tracking-tight">
                  {contacts.length === 0
                    ? 'Henüz karşılıklı takipleştiğin biri yok'
                    : 'Aramanla eşleşen kişi bulunamadı'}
                </p>
                <p className="mt-1 max-w-[240px] text-xs text-muted-foreground">
                  {contacts.length === 0
                    ? 'Forumda veya akışta kişilerin profiline gidip takipleşerek sohbet başlatabilirsin.'
                    : 'Farklı bir isim deneyebilirsin.'}
                </p>
                {contacts.length === 0 && (
                  <Button
                    size="sm"
                    variant="outline"
                    render={<Link href="/forum" />}
                    className="mt-4"
                  >
                    Forumda Keşfet
                  </Button>
                )}
              </div>
            ) : (
              enrichedContacts.map(({ contact, lastMessage, unreadCount }) => {
                const name = contact.name || 'Unirny Üyesi';
                const avatarSrc = contact.avatar_url || contact.avatar || null;
                const isSelected = activeUserId === contact.id;

                return (
                  <button
                    key={contact.id}
                    type="button"
                    onClick={() => {
                      setActiveUserId(contact.id);
                      router.replace(`/messages?user=${encodeURIComponent(contact.id)}`, {
                        scroll: false,
                      });
                    }}
                    className={`flex w-full cursor-pointer items-center gap-3 px-4 py-3.5 text-left transition-colors duration-150 ${
                      isSelected
                        ? 'bg-primary/[0.08] dark:bg-primary/[0.14]'
                        : 'hover:bg-muted/50 active:bg-muted/80'
                    }`}
                  >
                    <div className="relative shrink-0">
                      <Avatar className="h-11 w-11 ring-1 ring-black/5 dark:ring-white/10">
                        {avatarSrc && (
                          <AvatarImage src={avatarSrc} alt={name} className="object-cover" />
                        )}
                        <AvatarFallback className="bg-primary/12 text-sm font-semibold text-primary">
                          {getInitials(name)}
                        </AvatarFallback>
                      </Avatar>
                      {unreadCount > 0 && (
                        <span className="absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full bg-rose-500 ring-2 ring-card" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1 min-w-0 text-sm tracking-tight ${
                            unreadCount > 0 ? 'font-bold text-foreground' : 'font-semibold'
                          }`}
                        >
                          <span className="truncate">{name}</span>
                          <VerifiedBadge
                            isVerified={contact.is_verified}
                            platformRole={contact.platform_role}
                            size="xs"
                          />
                        </span>
                        {lastMessage && (
                          <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
                            {formatRelativeTime(lastMessage.created_at)}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex items-center justify-between gap-2">
                        <p
                          className={`truncate text-xs ${
                            unreadCount > 0
                              ? 'font-medium text-foreground'
                              : 'text-muted-foreground'
                          }`}
                        >
                          {lastMessage
                            ? `${lastMessage.sender_id === myUserId ? 'Sen: ' : ''}${lastMessage.content}`
                            : 'Henüz mesaj yok — merhaba de!'}
                        </p>
                        {unreadCount > 0 && (
                          <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-bold tabular-nums text-primary-foreground">
                            {unreadCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Sağ Panel: Aktif Sohbet Alanı */}
        <section
          className={`flex flex-col md:col-span-8 lg:col-span-8 min-h-0 ${
            activeContact ? 'flex' : 'hidden md:flex'
          }`}
        >
          {!activeContact ? (
            <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-primary/10 text-primary">
                <MessageCircle className="h-8 w-8" />
              </div>
              <h2 className="text-lg font-semibold tracking-tight">Sohbetini Seç</h2>
              <p className="mt-1 max-w-xs text-sm text-muted-foreground">
                Karşılıklı takipleştiğin arkadaşlarından birini seçerek anlık mesajlaşmaya başlayabilirsin.
              </p>
            </div>
          ) : (
            <>
              {/* Sohbet Üst Başlığı */}
              <div className="flex items-center gap-3 border-b border-black/5 dark:border-white/8 px-4 py-3">
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  onClick={() => {
                    setActiveUserId(null);
                    router.replace('/messages', { scroll: false });
                  }}
                  className="md:hidden shrink-0"
                  aria-label="Sohbet listesine dön"
                >
                  <ArrowLeft className="h-4 w-4" />
                </Button>

                <Link
                  href={`/users/${activeContact.id}`}
                  className="flex min-w-0 flex-1 items-center gap-3 group"
                >
                  <Avatar className="h-10 w-10 shrink-0 ring-1 ring-black/5 dark:ring-white/10">
                    {(activeContact.avatar_url || activeContact.avatar) && (
                      <AvatarImage
                        src={(activeContact.avatar_url || activeContact.avatar)!}
                        alt={activeContact.name || 'Kullanıcı'}
                        className="object-cover"
                      />
                    )}
                    <AvatarFallback className="bg-primary/12 text-xs font-semibold text-primary">
                      {getInitials(activeContact.name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className="flex items-center gap-1 min-w-0 text-sm font-semibold tracking-tight group-hover:text-primary transition-colors">
                      <span className="truncate">{activeContact.name || 'Unirny Üyesi'}</span>
                      <VerifiedBadge
                        isVerified={activeContact.is_verified}
                        platformRole={activeContact.platform_role}
                        size="xs"
                      />
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {[activeContact.university, activeContact.major || activeContact.faculty]
                        .filter(Boolean)
                        .join(' · ') || 'Profili görüntüle'}
                    </p>
                  </div>
                </Link>
              </div>

              {/* Mesaj Balonları */}
              <div className="flex-1 overflow-y-auto px-4 py-4 space-y-2.5 bg-muted/15">
                {activeConversationMessages.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center py-12 text-center">
                    <p className="text-sm font-medium text-muted-foreground">
                      {activeContact.name || 'Bu kullanıcı'} ile sohbeti başlat!
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground/80">
                      İlk mesajını aşağıya yazıp Enter&apos;a basabilirsin.
                    </p>
                  </div>
                ) : (
                  activeConversationMessages.map((msg) => {
                    const isMine = msg.sender_id === myUserId;
                    return (
                      <div
                        key={msg.id}
                        className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[82%] sm:max-w-[70%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed shadow-[0_1px_2px_rgba(0,0,0,0.04)] ${
                            isMine
                              ? 'rounded-br-md bg-primary text-primary-foreground'
                              : 'rounded-bl-md border border-black/5 dark:border-white/8 bg-card text-foreground'
                          }`}
                        >
                          <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                          <div
                            className={`mt-1 flex items-center justify-end gap-1 text-[10px] tabular-nums ${
                              isMine ? 'text-primary-foreground/75' : 'text-muted-foreground'
                            }`}
                          >
                            <time
                              dateTime={msg.created_at}
                              title={formatFullDateTime(msg.created_at)}
                            >
                              {formatMessageClock(msg.created_at)}
                            </time>
                            {isMine &&
                              (msg.is_read ? (
                                <CheckCheck className="h-3 w-3" />
                              ) : (
                                <Check className="h-3 w-3 opacity-75" />
                              ))}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Mesaj Gönderme Alanı */}
              <div className="border-t border-black/5 dark:border-white/8 bg-card p-3 sm:p-4">
                <div className="flex items-end gap-2">
                  <textarea
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={handleKeyDown}
                    rows={1}
                    placeholder="Bir mesaj yaz..."
                    disabled={sending}
                    className="max-h-32 min-h-[44px] flex-1 resize-none rounded-2xl border border-black/10 dark:border-white/10 bg-muted/40 px-4 py-2.5 text-base sm:text-sm outline-none transition-colors focus:border-ring focus:bg-background"
                  />
                  <Button
                    type="button"
                    onClick={() => void handleSendMessage()}
                    disabled={sending || !draft.trim()}
                    size="icon-lg"
                    aria-label="Mesaj gönder"
                    className="shrink-0 rounded-2xl"
                  >
                    {sending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

export default function MessagesPage() {
  return (
    <Suspense fallback={<MessagesSkeleton />}>
      <MessagesPageContent />
    </Suspense>
  );
}
