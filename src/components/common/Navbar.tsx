'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BookOpen,
  Calendar,
  ChevronDown,
  Compass,
  FolderKanban,
  GraduationCap,
  Home,
  Info,
  MessageSquare,
  MessagesSquare,
  Pin,
  PinOff,
  RotateCcw,
  Search,
  ShieldAlert,
  Store,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { openCommandMenu } from '@/components/common/CommandMenu';
import { triggerHaptic } from '@/lib/confetti';
import { AVATAR_UPDATED_EVENT, getInitials } from '@/lib/avatar';

import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { createClient } from '@/utils/supabase/client';
import NotificationBell from '@/components/common/NotificationBell';
import { MessagesNavButton } from '@/components/common/MessagesNavButton';
import { MobileNav } from '@/components/common/MobileNav';
import { ThemeToggle } from '@/components/theme-toggle';

type CachedNavAuth = {
  userId: string | null;
  email: string | null;
  name: string | null;
  avatarUrl: string | null;
  isAdmin: boolean;
  loaded: boolean;
};

type NavLinkItem = {
  href: string;
  label: string;
  icon: LucideIcon;
};

// Sayfa geçişlerinde tekrarlı auth/profil sorgusunu engellemek için modül içi önbellek
let navAuthCache: CachedNavAuth = {
  userId: null,
  email: null,
  name: null,
  avatarUrl: null,
  isAdmin: false,
  loaded: false,
};

const STORAGE_KEY = 'unirny_pinned_nav';
const MAX_PINNED_LINKS = 5;

const ALL_NAV_LINKS: NavLinkItem[] = [
  { href: '/', label: 'Ana Sayfa', icon: Home },
  { href: '/feed', label: 'Akış', icon: MessageSquare },
  { href: '/forum', label: 'Forum', icon: MessagesSquare },
  { href: '/events', label: 'Etkinlikler', icon: Calendar },
  { href: '/projects', label: 'Projeler', icon: FolderKanban },
  { href: '/matching', label: 'Keşfet', icon: Compass },
  { href: '/groups', label: 'Topluluklar', icon: Users },
  { href: '/homeworks', label: 'Kaynaklar', icon: BookOpen },
  { href: '/market', label: 'Pazar', icon: Store },
  { href: '/mentorship', label: 'Mentörlük', icon: GraduationCap },
  { href: '/about', label: 'Hakkımızda', icon: Info },
];

const DEFAULT_PINNED_HREFS = ['/', '/feed', '/forum', '/events', '/projects'];
const VALID_HREF_SET = new Set(ALL_NAV_LINKS.map((item) => item.href));

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();

  const [authState, setAuthState] = useState<CachedNavAuth>(navAuthCache);
  const [mounted, setMounted] = useState(false);
  const [pinnedHrefs, setPinnedHrefs] = useState<string[]>(DEFAULT_PINNED_HREFS);

  // SSR hydration uyarısı olmaması için kullanıcı sabitleme tercihini client mount sonrası yükle
  useEffect(() => {
    setMounted(true);
    if (typeof window === 'undefined') return;

    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);

      if (!Array.isArray(parsed)) {
        window.localStorage.removeItem(STORAGE_KEY);
        return;
      }

      const sanitized = Array.from(
        new Set(
          parsed.filter(
            (href): href is string => typeof href === 'string' && VALID_HREF_SET.has(href)
          )
        )
      ).slice(0, MAX_PINNED_LINKS);

      setPinnedHrefs(sanitized);
    } catch {
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Sessizce geç
      }
      setPinnedHrefs(DEFAULT_PINNED_HREFS);
    }
  }, []);

  const persistPinnedHrefs = (next: string[]) => {
    const cleanHrefs = Array.from(
      new Set(next.filter((href) => typeof href === 'string' && VALID_HREF_SET.has(href)))
    ).slice(0, MAX_PINNED_LINKS);

    setPinnedHrefs(cleanHrefs);
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cleanHrefs));
    } catch {
      // Depolama dolu/engelli ise sessizce geç
    }
  };

  const handleTogglePin = (item: NavLinkItem) => {
    const isPinned = pinnedHrefs.includes(item.href);

    if (isPinned) {
      const next = pinnedHrefs.filter((href) => href !== item.href);
      persistPinnedHrefs(next);
      triggerHaptic(8);
      toast.success(`"${item.label}" Daha Fazla menüsüne taşındı`);
      return;
    }

    if (pinnedHrefs.length >= MAX_PINNED_LINKS) {
      toast.info(
        `Üst barda en fazla ${MAX_PINNED_LINKS} link sabitlenebilir. Önce bir bağlantının sabitlemesini kaldırın.`
      );
      return;
    }

    const next = [...pinnedHrefs, item.href];
    persistPinnedHrefs(next);
    triggerHaptic(8);
    toast.success(`"${item.label}" üst bara sabitlendi`);
  };

  const handleResetPinned = () => {
    setPinnedHrefs(DEFAULT_PINNED_HREFS);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Sessizce geç
      }
    }
    triggerHaptic(8);
    toast.success('Üst menü varsayılanlara sıfırlandı');
  };

  useEffect(() => {
    let active = true;
    const supabase = createClient();

    async function syncAuth(forceRefresh = false) {
      if (navAuthCache.loaded && !forceRefresh) {
        if (active) setAuthState(navAuthCache);
        return;
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();

      const sessionUser = session?.user ?? null;
      if (!sessionUser) {
        navAuthCache = {
          userId: null,
          email: null,
          name: null,
          avatarUrl: null,
          isAdmin: false,
          loaded: true,
        };
        if (active) setAuthState(navAuthCache);
        return;
      }

      // Kullanıcıyı anında göster, profil/rol/avatar kontrolünü bloklamadan arka planda tamamla
      const quickState: CachedNavAuth = {
        userId: sessionUser.id,
        email: sessionUser.email ?? null,
        name: navAuthCache.userId === sessionUser.id ? navAuthCache.name : null,
        avatarUrl: navAuthCache.userId === sessionUser.id ? navAuthCache.avatarUrl : null,
        isAdmin: navAuthCache.userId === sessionUser.id ? navAuthCache.isAdmin : false,
        loaded: true,
      };
      navAuthCache = quickState;
      if (active) setAuthState(quickState);

      const { data: profile } = await supabase
        .from('profiles')
        .select('platform_role, name, avatar_url')
        .eq('id', sessionUser.id)
        .maybeSingle();

      const normalizedRole = (profile?.platform_role || '').trim().toLowerCase();
      const isAdmin = normalizedRole === 'admin' || normalizedRole === 'super_admin';

      navAuthCache = {
        userId: sessionUser.id,
        email: sessionUser.email ?? null,
        name: profile?.name ?? null,
        avatarUrl: profile?.avatar_url ?? null,
        isAdmin,
        loaded: true,
      };
      if (active) setAuthState(navAuthCache);
    }

    syncAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || !session?.user) {
        navAuthCache = {
          userId: null,
          email: null,
          name: null,
          avatarUrl: null,
          isAdmin: false,
          loaded: true,
        };
        if (active) setAuthState(navAuthCache);
      } else if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
        void syncAuth(true);
      }
    });

    const handleAvatarUpdated = (event: Event) => {
      const customEvent = event as CustomEvent<{ avatarUrl: string | null }>;
      if (!navAuthCache.userId) return;
      navAuthCache = {
        ...navAuthCache,
        avatarUrl: customEvent.detail?.avatarUrl ?? null,
      };
      if (active) setAuthState(navAuthCache);
    };

    window.addEventListener(AVATAR_UPDATED_EVENT, handleAvatarUpdated);

    return () => {
      active = false;
      subscription.unsubscribe();
      window.removeEventListener(AVATAR_UPDATED_EVENT, handleAvatarUpdated);
    };
  }, []);

  const handleSignOut = async () => {
    const supabase = createClient();
    navAuthCache = {
      userId: null,
      email: null,
      name: null,
      avatarUrl: null,
      isAdmin: false,
      loaded: true,
    };
    setAuthState(navAuthCache);
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  };

  const effectivePinnedHrefs = mounted ? pinnedHrefs : DEFAULT_PINNED_HREFS;

  const pinnedLinks = effectivePinnedHrefs
    .map((href) => ALL_NAV_LINKS.find((item) => item.href === href))
    .filter((item): item is NavLinkItem => Boolean(item));

  const unpinnedLinks = ALL_NAV_LINKS.filter((item) => !effectivePinnedHrefs.includes(item.href));

  const isMoreActive = unpinnedLinks.some((item) =>
    item.href === '/'
      ? pathname === '/'
      : pathname === item.href || pathname.startsWith(`${item.href}/`)
  );

  const isDefaultOrder =
    effectivePinnedHrefs.length === DEFAULT_PINNED_HREFS.length &&
    effectivePinnedHrefs.every((href, idx) => href === DEFAULT_PINNED_HREFS[idx]);

  return (
    <nav className="sticky top-0 z-40 border-b border-black/5 dark:border-white/10 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container mx-auto flex h-14 items-center justify-between gap-3 px-4">
        <div className="flex items-center gap-5 xl:gap-7 min-w-0">
          <Link href="/" prefetch={true} className="flex items-center space-x-2 shrink-0">
            <span className="inline-block font-bold text-lg tracking-tight">unirny</span>
          </Link>

          <div className="hidden lg:flex items-center gap-3 xl:gap-4">
            {pinnedLinks.map((item) => {
              const isActive =
                item.href === '/'
                  ? pathname === '/'
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <div
                  key={item.href}
                  className="group/nav inline-flex items-center gap-0.5 rounded-lg px-1.5 py-1 transition-colors hover:bg-muted/50 shrink-0"
                >
                  <Link
                    href={item.href}
                    prefetch={true}
                    className={`text-sm font-medium transition-colors hover:text-primary whitespace-nowrap shrink-0 ${
                      isActive ? 'text-foreground font-semibold' : 'text-muted-foreground'
                    }`}
                  >
                    {item.label}
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleTogglePin(item)}
                    title={`"${item.label}" sabitlemesini kaldır`}
                    aria-label={`"${item.label}" sabitlemesini kaldır`}
                    className="ml-0.5 inline-flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground/60 opacity-0 transition-all duration-150 group-hover/nav:opacity-100 focus-visible:opacity-100 hover:bg-muted hover:text-foreground active:scale-90"
                  >
                    <PinOff className="h-3 w-3" />
                  </button>
                </div>
              );
            })}

            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <button
                    type="button"
                    className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-sm font-medium transition-all duration-150 hover:bg-muted/70 hover:text-foreground active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer outline-none ${
                      isMoreActive ? 'text-foreground font-semibold bg-muted/50' : 'text-muted-foreground'
                    }`}
                  />
                }
              >
                <span>Daha Fazla</span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-75" />
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="start"
                sideOffset={8}
                className="w-64 rounded-2xl border border-black/8 dark:border-white/10 p-1.5 shadow-xl"
              >
                <DropdownMenuGroup>
                  <DropdownMenuLabel className="flex items-center justify-between px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    <span>Diğer Sayfalar</span>
                    <span className="tabular-nums font-medium normal-case">
                      Sabit: {pinnedLinks.length}/{MAX_PINNED_LINKS}
                    </span>
                  </DropdownMenuLabel>

                  <div className="space-y-0.5">
                    {unpinnedLinks.map((item) => {
                      const Icon = item.icon;
                      const isActive =
                        item.href === '/'
                          ? pathname === '/'
                          : pathname === item.href || pathname.startsWith(`${item.href}/`);
                      const canPinMore = pinnedLinks.length < MAX_PINNED_LINKS;

                      return (
                        <div
                          key={item.href}
                          className="flex items-center justify-between gap-1 rounded-xl pr-1 transition-colors hover:bg-muted/60"
                        >
                          <DropdownMenuItem
                            render={<Link href={item.href} prefetch={true} />}
                            className={`flex-1 cursor-pointer rounded-xl px-2.5 py-2 text-sm focus:bg-transparent ${
                              isActive ? 'font-semibold text-primary' : ''
                            }`}
                          >
                            <Icon className="h-4 w-4 shrink-0" />
                            <span className="whitespace-nowrap">{item.label}</span>
                          </DropdownMenuItem>
                          <button
                            type="button"
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              handleTogglePin(item);
                            }}
                            title={
                              canPinMore
                                ? `"${item.label}" üst bara sabitle`
                                : `En fazla ${MAX_PINNED_LINKS} link sabitlenebilir`
                            }
                            aria-label={`"${item.label}" üst bara sabitle`}
                            className={`inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg transition-all duration-150 active:scale-90 ${
                              canPinMore
                                ? 'text-muted-foreground hover:bg-primary/10 hover:text-primary'
                                : 'text-muted-foreground/45 hover:bg-muted hover:text-muted-foreground'
                            }`}
                          >
                            <Pin className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </DropdownMenuGroup>

                {pinnedLinks.length > 0 && (
                  <>
                    <DropdownMenuSeparator className="my-1.5" />
                    <DropdownMenuGroup>
                      <DropdownMenuLabel className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Üst Barda Sabit
                      </DropdownMenuLabel>
                      <div className="space-y-0.5">
                        {pinnedLinks.map((item) => {
                          const Icon = item.icon;
                          return (
                            <div
                              key={`pinned-${item.href}`}
                              className="flex items-center justify-between gap-1 rounded-xl pr-1 transition-colors hover:bg-muted/60"
                            >
                              <DropdownMenuItem
                                render={<Link href={item.href} prefetch={true} />}
                                className="flex-1 cursor-pointer rounded-xl px-2.5 py-1.5 text-xs text-muted-foreground focus:bg-transparent"
                              >
                                <Icon className="h-3.5 w-3.5 shrink-0" />
                                <span className="whitespace-nowrap">{item.label}</span>
                              </DropdownMenuItem>
                              <button
                                type="button"
                                onPointerDown={(e) => e.stopPropagation()}
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  handleTogglePin(item);
                                }}
                                title={`"${item.label}" sabitlemesini kaldır`}
                                aria-label={`"${item.label}" sabitlemesini kaldır`}
                                className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-primary/10 text-primary transition-all duration-150 hover:bg-destructive/10 hover:text-destructive active:scale-90"
                              >
                                <Pin className="h-3.5 w-3.5 fill-current" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </DropdownMenuGroup>
                  </>
                )}

                <DropdownMenuSeparator className="my-1.5" />
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    handleResetPinned();
                  }}
                  disabled={isDefaultOrder}
                  className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-medium text-muted-foreground transition-all duration-150 hover:bg-muted hover:text-foreground active:scale-[0.98] disabled:cursor-default disabled:opacity-45"
                >
                  <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                  <span>Varsayılanlara Sıfırla</span>
                </button>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {authState.isAdmin && (
            <Link
              href="/admin"
              prefetch={true}
              className="hidden lg:inline-flex items-center gap-1.5 rounded-xl border border-red-500/50 bg-red-500/10 px-2.5 py-1.5 text-xs font-semibold text-red-600 dark:text-red-400 transition-all duration-150 hover:bg-red-500/20 active:scale-[0.98] whitespace-nowrap shrink-0"
            >
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
              <span>Admin Paneli</span>
            </Link>
          )}

          <button
            type="button"
            onClick={openCommandMenu}
            aria-label="Hızlı arama aç (Ctrl+K)"
            className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-xl border border-black/8 dark:border-white/10 bg-muted/40 px-2.5 text-xs text-muted-foreground transition-all duration-150 hover:bg-muted hover:text-foreground active:scale-[0.98] cursor-pointer whitespace-nowrap"
          >
            <Search className="h-4 w-4 shrink-0" />
            <span className="hidden xl:inline-flex items-center gap-2">
              <span>Ara...</span>
              <kbd className="inline-flex items-center rounded-md border border-black/10 dark:border-white/10 bg-background px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground">
                Ctrl+K
              </kbd>
            </span>
          </button>
          {authState.userId ? (
            <>
              <MessagesNavButton userId={authState.userId} />
              <NotificationBell userId={authState.userId} />
              <Link href="/profile" prefetch={true} aria-label="Profilim" className="shrink-0">
                <Avatar className="h-8 w-8 ring-1 ring-black/10 dark:ring-white/15 transition-transform duration-150 hover:scale-105 active:scale-95">
                  {authState.avatarUrl && (
                    <AvatarImage
                      src={authState.avatarUrl}
                      alt={authState.name || 'Profilim'}
                      className="object-cover"
                    />
                  )}
                  <AvatarFallback className="bg-primary/12 text-xs font-semibold text-primary">
                    {getInitials(authState.name, authState.email)}
                  </AvatarFallback>
                </Avatar>
              </Link>
              <Button
                variant="default"
                size="sm"
                type="button"
                onClick={handleSignOut}
                className="hidden sm:inline-flex"
              >
                Çıkış
              </Button>
              <ThemeToggle />
            </>
          ) : authState.loaded ? (
            <>
              <Button
                variant="ghost"
                size="sm"
                className="hidden sm:inline-flex"
                render={<Link href="/login" prefetch={true} />}
              >
                Giriş Yap
              </Button>
              <Button
                variant="default"
                size="sm"
                render={<Link href="/register" prefetch={true} />}
              >
                Kayıt Ol
              </Button>
              <ThemeToggle />
            </>
          ) : (
            <ThemeToggle />
          )}
          <MobileNav
            isLoggedIn={Boolean(authState.userId)}
            userEmail={authState.email}
            isAdmin={authState.isAdmin}
            onSignOut={handleSignOut}
          />
        </div>
      </div>
    </nav>
  );
}
