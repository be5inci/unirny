'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BookOpen,
  ChevronDown,
  Compass,
  GraduationCap,
  Info,
  Search,
  ShieldAlert,
  Store,
  Users,
} from 'lucide-react';
import { openCommandMenu } from '@/components/common/CommandMenu';

import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { createClient } from '@/utils/supabase/client';
import NotificationBell from '@/components/common/NotificationBell';
import { MobileNav } from '@/components/common/MobileNav';
import { ThemeToggle } from '@/components/theme-toggle';

type CachedNavAuth = {
  userId: string | null;
  email: string | null;
  isAdmin: boolean;
  loaded: boolean;
};

// Sayfa geçişlerinde tekrarlı auth/profil sorgusunu engellemek için modül içi önbellek
let navAuthCache: CachedNavAuth = {
  userId: null,
  email: null,
  isAdmin: false,
  loaded: false,
};

const PRIMARY_LINKS = [
  { href: '/', label: 'Ana Sayfa' },
  { href: '/feed', label: 'Akış' },
  { href: '/forum', label: 'Forum' },
  { href: '/events', label: 'Etkinlikler' },
  { href: '/projects', label: 'Projeler' },
];

const MORE_LINKS = [
  { href: '/matching', label: 'Keşfet', icon: Compass },
  { href: '/groups', label: 'Topluluklar', icon: Users },
  { href: '/homeworks', label: 'Kaynaklar', icon: BookOpen },
  { href: '/market', label: 'Pazar', icon: Store },
  { href: '/mentorship', label: 'Mentörlük', icon: GraduationCap },
  { href: '/about', label: 'Hakkımızda', icon: Info },
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();

  const [authState, setAuthState] = useState<CachedNavAuth>(navAuthCache);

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
        navAuthCache = { userId: null, email: null, isAdmin: false, loaded: true };
        if (active) setAuthState(navAuthCache);
        return;
      }

      // Kullanıcıyı anında göster, rol kontrolünü bloklamadan arka planda tamamla
      const quickState: CachedNavAuth = {
        userId: sessionUser.id,
        email: sessionUser.email ?? null,
        isAdmin: navAuthCache.userId === sessionUser.id ? navAuthCache.isAdmin : false,
        loaded: true,
      };
      navAuthCache = quickState;
      if (active) setAuthState(quickState);

      const { data: profile } = await supabase
        .from('profiles')
        .select('platform_role')
        .eq('id', sessionUser.id)
        .maybeSingle();

      const isAdmin =
        profile?.platform_role === 'admin' || profile?.platform_role === 'super_admin';

      navAuthCache = {
        userId: sessionUser.id,
        email: sessionUser.email ?? null,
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
        navAuthCache = { userId: null, email: null, isAdmin: false, loaded: true };
        if (active) setAuthState(navAuthCache);
      } else if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
        void syncAuth(true);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const handleSignOut = async () => {
    const supabase = createClient();
    navAuthCache = { userId: null, email: null, isAdmin: false, loaded: true };
    setAuthState(navAuthCache);
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  };

  const isMoreActive = MORE_LINKS.some(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
  );

  return (
    <nav className="sticky top-0 z-40 border-b border-black/5 dark:border-white/10 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container mx-auto flex h-14 items-center justify-between gap-3 px-4">
        <div className="flex items-center gap-5 xl:gap-7 min-w-0">
          <Link href="/" prefetch={true} className="flex items-center space-x-2 shrink-0">
            <span className="inline-block font-bold text-lg tracking-tight">unirny</span>
          </Link>

          <div className="hidden lg:flex items-center gap-4 xl:gap-5">
            {PRIMARY_LINKS.map((item) => {
              const isActive =
                item.href === '/'
                  ? pathname === '/'
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={true}
                  className={`text-sm font-medium transition-colors hover:text-primary whitespace-nowrap shrink-0 ${
                    isActive ? 'text-foreground font-semibold' : 'text-muted-foreground'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}

            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <button
                    type="button"
                    className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm font-medium transition-colors hover:bg-muted/70 hover:text-foreground whitespace-nowrap shrink-0 cursor-pointer outline-none ${
                      isMoreActive ? 'text-foreground font-semibold' : 'text-muted-foreground'
                    }`}
                  />
                }
              >
                <span>Daha Fazla</span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-75" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" sideOffset={8} className="w-48 rounded-2xl p-1.5">
                {MORE_LINKS.map((item) => {
                  const Icon = item.icon;
                  const isActive =
                    pathname === item.href || pathname.startsWith(`${item.href}/`);
                  return (
                    <DropdownMenuItem
                      key={item.href}
                      render={<Link href={item.href} prefetch={true} />}
                      className={`cursor-pointer rounded-xl px-2.5 py-2 text-sm ${
                        isActive ? 'bg-primary/10 font-semibold text-primary' : ''
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="whitespace-nowrap">{item.label}</span>
                    </DropdownMenuItem>
                  );
                })}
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
              <NotificationBell userId={authState.userId} />
              <Link href="/profile" prefetch={true} aria-label="Profilim" className="shrink-0">
                <Avatar className="h-8 w-8">
                  <AvatarImage
                    src={`https://ui-avatars.com/api/?name=${encodeURIComponent(authState.email || 'U')}`}
                    alt="User"
                  />
                  <AvatarFallback>U</AvatarFallback>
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
