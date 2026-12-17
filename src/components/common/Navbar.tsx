'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Search, Store } from 'lucide-react';
import { openCommandMenu } from '@/components/common/CommandMenu';

import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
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

const DESKTOP_LINKS = [
  { href: '/', label: 'Ana Sayfa' },
  { href: '/feed', label: 'Akış' },
  { href: '/forum', label: 'Forum' },
  { href: '/events', label: 'Etkinlikler' },
  { href: '/about', label: 'Hakkımızda' },
  { href: '/projects', label: 'Projeler' },
  { href: '/matching', label: 'Keşfet' },
  { href: '/groups', label: 'Topluluklar' },
  { href: '/homeworks', label: 'Kaynaklar' },
  { href: '/market', label: 'Pazar', hasStoreIcon: true },
  { href: '/mentorship', label: 'Mentörlük' },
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

  return (
    <nav className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container mx-auto flex h-14 items-center justify-between gap-2 px-4">
        <div className="flex items-center gap-4 xl:gap-8 min-w-0">
          <Link href="/" prefetch={true} className="flex items-center space-x-2 shrink-0">
            <span className="inline-block font-bold text-lg tracking-tight">unirny</span>
          </Link>
          <div className="hidden lg:flex items-center gap-4 xl:gap-5">
            {DESKTOP_LINKS.map((item) => {
              const isActive =
                item.href === '/'
                  ? pathname === '/'
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={true}
                  className={`text-sm font-medium transition-colors hover:text-primary whitespace-nowrap ${
                    item.hasStoreIcon ? 'flex items-center gap-1' : ''
                  } ${isActive ? 'text-foreground font-semibold' : 'text-muted-foreground'}`}
                >
                  {item.hasStoreIcon && <Store className="h-4 w-4 shrink-0" />}
                  {item.label}
                </Link>
              );
            })}
            {authState.isAdmin && (
              <Link
                href="/admin"
                prefetch={true}
                className="text-xs font-bold text-red-500 transition-colors hover:text-red-600 border border-red-500 rounded-md px-2 py-1 whitespace-nowrap"
              >
                Admin Paneli
              </Link>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={openCommandMenu}
            aria-label="Hızlı arama aç (Ctrl+K)"
            className="inline-flex h-9 items-center gap-2 rounded-xl border border-black/8 dark:border-white/10 bg-muted/40 px-2.5 text-xs text-muted-foreground transition-all duration-150 hover:bg-muted hover:text-foreground active:scale-[0.98] cursor-pointer"
          >
            <Search className="h-4 w-4 shrink-0" />
            <span className="hidden xl:inline">Ara...</span>
            <kbd className="hidden xl:inline-flex items-center rounded-md border border-black/10 dark:border-white/10 bg-background px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground">
              ⌘K
            </kbd>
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
