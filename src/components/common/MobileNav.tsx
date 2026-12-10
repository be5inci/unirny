'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BookOpen,
  Calendar,
  Compass,
  FolderKanban,
  Home,
  Info,
  LogIn,
  LogOut,
  Menu,
  MessageSquare,
  ShieldAlert,
  Store,
  User,
  UserPlus,
  Users,
  X,
  GraduationCap,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { signOut } from '@/app/auth-actions';

type MobileNavProps = {
  isLoggedIn: boolean;
  userEmail?: string | null;
  isAdmin: boolean;
};

const NAV_LINKS = [
  { href: '/', label: 'Ana Sayfa', icon: Home },
  { href: '/feed', label: 'Akış', icon: MessageSquare },
  { href: '/events', label: 'Etkinlikler', icon: Calendar },
  { href: '/projects', label: 'Projeler', icon: FolderKanban },
  { href: '/matching', label: 'Keşfet', icon: Compass },
  { href: '/groups', label: 'Topluluklar', icon: Users },
  { href: '/homeworks', label: 'Kaynaklar', icon: BookOpen },
  { href: '/market', label: 'Pazar', icon: Store },
  { href: '/mentorship', label: 'Mentörlük', icon: GraduationCap },
  { href: '/about', label: 'Hakkımızda', icon: Info },
];

export function MobileNav({ isLoggedIn, userEmail, isAdmin }: MobileNavProps) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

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

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Mobil navigasyon">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150"
            onClick={() => setOpen(false)}
          />

          {/* Slide-over Drawer */}
          <div className="fixed inset-y-0 right-0 z-50 flex w-[min(86vw,320px)] flex-col border-l bg-background shadow-2xl animate-in slide-in-from-right duration-200">
            <div className="flex h-14 items-center justify-between border-b px-4 shrink-0">
              <Link
                href="/"
                onClick={() => setOpen(false)}
                className="font-bold text-lg tracking-tight"
              >
                unirny
              </Link>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setOpen(false)}
                aria-label="Menüyü kapat"
                className="min-h-10 min-w-10"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>

            <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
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
                    onClick={() => setOpen(false)}
                    className={`flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-primary text-primary-foreground shadow-xs'
                        : 'text-foreground/80 hover:bg-muted hover:text-foreground'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}

              {isAdmin && (
                <Link
                  href="/admin"
                  onClick={() => setOpen(false)}
                  className={`mt-2 flex min-h-[44px] items-center gap-3 rounded-xl border px-3.5 text-sm font-semibold transition-colors ${
                    pathname.startsWith('/admin')
                      ? 'border-red-600 bg-red-600 text-white'
                      : 'border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-400 hover:bg-red-500/20'
                  }`}
                >
                  <ShieldAlert className="h-4 w-4 shrink-0" />
                  <span>Admin Paneli</span>
                </Link>
              )}
            </nav>

            <div className="border-t bg-muted/20 p-4 space-y-2.5 shrink-0">
              {isLoggedIn ? (
                <>
                  <Link
                    href="/profile"
                    onClick={() => setOpen(false)}
                    className="flex min-h-[44px] items-center gap-3 rounded-xl border bg-background px-3.5 text-sm font-medium hover:bg-muted transition-colors"
                  >
                    <User className="h-4 w-4 shrink-0 text-primary" />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold leading-tight">Profilim</p>
                      {userEmail && (
                        <p className="text-xs text-muted-foreground truncate">{userEmail}</p>
                      )}
                    </div>
                  </Link>
                  <form action={signOut}>
                    <Button
                      variant="destructive"
                      type="submit"
                      className="w-full min-h-[44px] justify-center"
                    >
                      <LogOut className="h-4 w-4 mr-2" />
                      Çıkış Yap
                    </Button>
                  </form>
                </>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant="outline"
                    className="w-full min-h-[44px]"
                    render={<Link href="/login" onClick={() => setOpen(false)} />}
                  >
                    <LogIn className="h-4 w-4 mr-1.5" />
                    Giriş Yap
                  </Button>
                  <Button
                    variant="default"
                    className="w-full min-h-[44px]"
                    render={<Link href="/register" onClick={() => setOpen(false)} />}
                  >
                    <UserPlus className="h-4 w-4 mr-1.5" />
                    Kayıt Ol
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
