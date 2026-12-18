'use client';

import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BookOpen,
  Calendar,
  Compass,
  FolderKanban,
  GraduationCap,
  Home,
  Info,
  LogIn,
  LogOut,
  Menu,
  MessageCircle,
  MessageSquare,
  MessagesSquare,
  ShieldAlert,
  Store,
  User,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';

type MobileNavProps = {
  isLoggedIn: boolean;
  userEmail?: string | null;
  isAdmin: boolean;
  onSignOut?: () => void | Promise<void>;
};

const NAV_LINKS = [
  { href: '/', label: 'Ana Sayfa', icon: Home },
  { href: '/feed', label: 'Akış', icon: MessageSquare },
  { href: '/forum', label: 'Forum', icon: MessagesSquare },
  { href: '/messages', label: 'Mesajlar', icon: MessageCircle },
  { href: '/events', label: 'Etkinlikler', icon: Calendar },
  { href: '/projects', label: 'Projeler', icon: FolderKanban },
  { href: '/matching', label: 'Keşfet', icon: Compass },
  { href: '/groups', label: 'Topluluklar', icon: Users },
  { href: '/homeworks', label: 'Kaynaklar', icon: BookOpen },
  { href: '/market', label: 'Pazar', icon: Store },
  { href: '/mentorship', label: 'Mentörlük', icon: GraduationCap },
  { href: '/about', label: 'Hakkımızda', icon: Info },
];

export function MobileNav({ isLoggedIn, userEmail, isAdmin, onSignOut }: MobileNavProps) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    setMounted(true);
  }, []);

  const unlockScroll = useCallback(() => {
    document.body.style.overflow = '';
    document.documentElement.style.overflow = '';
  }, []);

  const closeMenu = useCallback(() => {
    unlockScroll();
    setOpen(false);
  }, [unlockScroll]);

  useEffect(() => {
    if (!open) return;

    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeMenu();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      unlockScroll();
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, closeMenu, unlockScroll]);

  const handleSignOutClick = async () => {
    closeMenu();
    await onSignOut?.();
  };

  return (
    <div className="lg:hidden">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={() => setOpen(true)}
        aria-label="Menüyü aç"
        aria-expanded={open}
        className="min-h-10 min-w-10"
      >
        <Menu className="h-5 w-5" />
      </Button>

      {mounted &&
        open &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Mobil navigasyon menüsü"
            className="fixed inset-0 z-[100] flex h-[100dvh] w-screen flex-col bg-background text-foreground overflow-hidden lg:hidden"
          >
            {/* Üst Başlık: Logo & Kapat Butonu */}
            <div className="flex h-14 shrink-0 items-center justify-between border-b bg-background px-4">
              <Link
                href="/"
                prefetch={true}
                onClick={closeMenu}
                className="font-bold text-lg tracking-tight"
              >
                unirny
              </Link>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={closeMenu}
                aria-label="Menüyü kapat"
                className="min-h-10 min-w-10"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>

            {/* Kaydırılabilir İçerik: Profil Kartı + Navigasyon Linkleri + Çıkış / Giriş */}
            <div className="flex flex-1 flex-col overflow-y-auto bg-background px-4 py-4">
              {isLoggedIn && (
                <Link
                  href="/profile"
                  prefetch={true}
                  onClick={closeMenu}
                  className="mb-4 flex min-h-[56px] shrink-0 items-center gap-3 rounded-xl border bg-muted/40 px-4 py-3 text-sm font-medium hover:bg-muted transition-colors"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <User className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold leading-tight text-foreground">Profilim</p>
                    {userEmail && (
                      <p className="text-xs text-muted-foreground truncate mt-0.5">
                        {userEmail}
                      </p>
                    )}
                  </div>
                </Link>
              )}

              <nav className="flex flex-col space-y-1">
                {NAV_LINKS.map((item) => {
                  const Icon = item.icon;
                  const isActive =
                    item.href === '/'
                      ? pathname === '/'
                      : pathname === item.href || pathname.startsWith(`${item.href}/`);

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      prefetch={true}
                      onClick={closeMenu}
                      className={`flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 text-base font-medium transition-colors ${
                        isActive
                          ? 'bg-primary text-primary-foreground shadow-xs'
                          : 'text-foreground hover:bg-muted'
                      }`}
                    >
                      <Icon className="h-5 w-5 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}

                {isAdmin && (
                  <Link
                    href="/admin"
                    prefetch={true}
                    onClick={closeMenu}
                    className={`mt-2 flex min-h-[44px] items-center gap-3 rounded-xl border px-3.5 text-base font-semibold transition-colors ${
                      pathname.startsWith('/admin')
                        ? 'border-red-600 bg-red-600 text-white'
                        : 'border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-400 hover:bg-red-500/20'
                    }`}
                  >
                    <ShieldAlert className="h-5 w-5 shrink-0" />
                    <span>Admin Paneli</span>
                  </Link>
                )}
              </nav>

              <div className="mt-auto pt-6 pb-2 border-t border-border/60">
                {isLoggedIn ? (
                  <Button
                    variant="destructive"
                    type="button"
                    onClick={handleSignOutClick}
                    className="w-full min-h-[44px] justify-center text-base font-medium"
                  >
                    <LogOut className="h-4 w-4 mr-2" />
                    Çıkış Yap
                  </Button>
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    <Button
                      variant="outline"
                      className="w-full min-h-[44px]"
                      render={<Link href="/login" prefetch={true} onClick={closeMenu} />}
                    >
                      <LogIn className="h-4 w-4 mr-1.5" />
                      Giriş Yap
                    </Button>
                    <Button
                      variant="default"
                      className="w-full min-h-[44px]"
                      render={<Link href="/register" prefetch={true} onClick={closeMenu} />}
                    >
                      <UserPlus className="h-4 w-4 mr-1.5" />
                      Kayıt Ol
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
