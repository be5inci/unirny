'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { Command } from 'cmdk';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Calendar,
  Hash,
  Home,
  Loader2,
  MessageCircle,
  MessageSquare,
  MessagesSquare,
  Plus,
  Search,
  User,
  Users,
  X,
} from 'lucide-react';
import { createClient } from '@/utils/supabase/client';
import { formatRelativeTime, type Forum } from '@/lib/forum';

interface CommandThreadItem {
  id: string;
  title: string;
  forum_id: string;
  created_at: string;
}

const QUICK_PAGES = [
  { href: '/', label: 'Ana Sayfa', keywords: 'home baslangic', icon: Home },
  { href: '/forum', label: 'Forum', keywords: 'tartisma konular soru', icon: MessagesSquare },
  { href: '/forum/new', label: 'Yeni Konu Aç', keywords: 'paylas konu olustur', icon: Plus },
  { href: '/messages', label: 'Mesajlar', keywords: 'dm sohbet chat mesaj', icon: MessageCircle },
  { href: '/profile', label: 'Profilim', keywords: 'hesap ayarlar', icon: User },
  { href: '/feed', label: 'Kampüs Akışı', keywords: 'akis gonderi', icon: MessageSquare },
  { href: '/events', label: 'Etkinlikler', keywords: 'takvim konser', icon: Calendar },
  { href: '/groups', label: 'Topluluklar', keywords: 'kulup grup', icon: Users },
];

export const OPEN_COMMAND_MENU_EVENT = 'unirny:open-command-menu';

export function openCommandMenu() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(OPEN_COMMAND_MENU_EVENT));
  }
}

export function CommandMenu() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [search, setSearch] = useState('');
  const [forums, setForums] = useState<Forum[]>([]);
  const [threads, setThreads] = useState<CommandThreadItem[]>([]);
  const [loadingThreads, setLoadingThreads] = useState(false);
  const [forumsLoaded, setForumsLoaded] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Ctrl+K / Cmd+K kısayolu + Navbar arama ikonu olayı
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setOpen(false);
      }
    };

    const onOpenEvent = () => setOpen(true);

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener(OPEN_COMMAND_MENU_EVENT, onOpenEvent);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener(OPEN_COMMAND_MENU_EVENT, onOpenEvent);
    };
  }, []);

  // Açıldığında body scroll kilidi
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  // Forumları ilk açılışta yükle
  useEffect(() => {
    if (!open || forumsLoaded) return;
    let active = true;

    async function loadForums() {
      const { data } = await supabase
        .from('forums')
        .select('id, name, description, created_at')
        .order('created_at', { ascending: true })
        .limit(30);

      if (!active) return;
      if (data) setForums(data as Forum[]);
      setForumsLoaded(true);
    }

    void loadForums();
    return () => {
      active = false;
    };
  }, [open, forumsLoaded, supabase]);

  // Canlı konu araması (debounced)
  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoadingThreads(true);

    const timer = window.setTimeout(async () => {
      const trimmed = search.trim();
      const query = supabase
        .from('forum_threads')
        .select('id, title, forum_id, created_at')
        .order('created_at', { ascending: false })
        .limit(8);

      const { data } = trimmed
        ? await query.or(`title.ilike.%${trimmed}%,content.ilike.%${trimmed}%`)
        : await query;

      if (!active) return;
      setThreads((data || []) as CommandThreadItem[]);
      setLoadingThreads(false);
    }, search.trim() ? 180 : 0);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [open, search, supabase]);

  const forumNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const f of forums) map.set(f.id, f.name);
    return map;
  }, [forums]);

  const navigateTo = useCallback(
    (href: string) => {
      setOpen(false);
      setSearch('');
      router.push(href);
    },
    [router]
  );

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Hızlı arama ve komut paleti"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-[105] flex items-start justify-center bg-black/45 px-3 pt-[10vh] backdrop-blur-sm sm:px-4 sm:pt-[14vh]"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -6 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-black/10 dark:border-white/10 bg-popover text-popover-foreground shadow-[0_24px_60px_-12px_rgba(0,0,0,0.28)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_24px_60px_-12px_rgba(0,0,0,0.65)]"
          >
            <Command shouldFilter={true} className="flex flex-col">
              {/* Arama Satırı */}
              <div className="flex items-center gap-2.5 border-b border-black/5 dark:border-white/8 px-3.5">
                <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
                <Command.Input
                  autoFocus
                  value={search}
                  onValueChange={setSearch}
                  placeholder="Sayfa, forum veya konu ara..."
                  className="h-12 w-full bg-transparent text-base sm:text-sm outline-none placeholder:text-muted-foreground"
                />
                {loadingThreads && (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin text-muted-foreground" />
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                  aria-label="Kapat"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Sonuç Listesi */}
              <Command.List className="max-h-[58vh] overflow-y-auto p-2 space-y-2">
                <Command.Empty className="py-10 text-center text-sm text-muted-foreground">
                  Aramanızla eşleşen sonuç bulunamadı.
                </Command.Empty>

                {/* Hızlı Sayfalar */}
                <Command.Group
                  heading="Hızlı Sayfalar"
                  className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-muted-foreground"
                >
                  {QUICK_PAGES.map((page) => {
                    const Icon = page.icon;
                    return (
                      <Command.Item
                        key={page.href}
                        value={`${page.label} ${page.keywords} ${page.href}`}
                        onSelect={() => navigateTo(page.href)}
                        className="flex cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2.5 text-sm transition-colors aria-selected:bg-muted aria-selected:text-foreground"
                      >
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-muted/80 text-muted-foreground">
                          <Icon className="h-3.5 w-3.5" />
                        </span>
                        <span className="font-medium tracking-tight">{page.label}</span>
                        <span className="ml-auto text-xs text-muted-foreground">{page.href}</span>
                      </Command.Item>
                    );
                  })}
                </Command.Group>

                {/* Forumlar */}
                {forums.length > 0 && (
                  <Command.Group
                    heading="Forumlar"
                    className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-muted-foreground"
                  >
                    {forums.map((forum) => (
                      <Command.Item
                        key={forum.id}
                        value={`forum ${forum.name} ${forum.description || ''}`}
                        onSelect={() => navigateTo(`/forum?forum=${encodeURIComponent(forum.id)}`)}
                        className="flex cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2.5 text-sm transition-colors aria-selected:bg-muted aria-selected:text-foreground"
                      >
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                          <Hash className="h-3.5 w-3.5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium tracking-tight">{forum.name}</p>
                          {forum.description && (
                            <p className="truncate text-xs text-muted-foreground">
                              {forum.description}
                            </p>
                          )}
                        </div>
                      </Command.Item>
                    ))}
                  </Command.Group>
                )}

                {/* Canlı Forum Konuları */}
                {threads.length > 0 && (
                  <Command.Group
                    heading={search.trim() ? 'Eşleşen Konular' : 'Son Forum Konuları'}
                    className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-muted-foreground"
                  >
                    {threads.map((thread) => (
                      <Command.Item
                        key={thread.id}
                        value={`konu ${thread.title} ${forumNameById.get(thread.forum_id) || ''}`}
                        onSelect={() => navigateTo(`/forum/${thread.id}`)}
                        className="flex cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2.5 text-sm transition-colors aria-selected:bg-muted aria-selected:text-foreground"
                      >
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-muted/80 text-muted-foreground">
                          <MessagesSquare className="h-3.5 w-3.5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium tracking-tight">{thread.title}</p>
                          <p className="truncate text-xs text-muted-foreground tabular-nums">
                            {forumNameById.get(thread.forum_id) || 'Forum'} ·{' '}
                            {formatRelativeTime(thread.created_at)}
                          </p>
                        </div>
                      </Command.Item>
                    ))}
                  </Command.Group>
                )}
              </Command.List>

              {/* Alt İpucu Çubuğu */}
              <div className="hidden items-center justify-between border-t border-black/5 dark:border-white/8 bg-muted/30 px-3.5 py-2 text-[11px] text-muted-foreground sm:flex">
                <span>Seçmek için Enter, kapatmak için Esc</span>
                <kbd className="rounded-md border border-black/10 dark:border-white/10 bg-background px-1.5 py-0.5 font-mono text-[10px]">
                  Ctrl / ⌘ + K
                </kbd>
              </div>
            </Command>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
