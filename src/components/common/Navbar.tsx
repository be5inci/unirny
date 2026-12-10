import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { createClient } from '@/utils/supabase/server';
import { signOut } from '@/app/auth-actions';
import NotificationBell from '@/components/common/NotificationBell';
import { MobileNav } from '@/components/common/MobileNav';
import { Store } from 'lucide-react';
import { ThemeToggle } from '@/components/theme-toggle';

export async function Navbar() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  let isAdmin = false;
  if (user) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('platform_role')
      .eq('id', user.id)
      .single();

    if (profile?.platform_role === 'admin' || profile?.platform_role === 'super_admin') {
      isAdmin = true;
    }
  }

  return (
    <nav className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container mx-auto flex h-14 items-center justify-between gap-2 px-4">
        <div className="flex items-center gap-4 xl:gap-8 min-w-0">
          <Link href="/" className="flex items-center space-x-2 shrink-0">
            <span className="inline-block font-bold text-lg tracking-tight">unirny</span>
          </Link>
          <div className="hidden lg:flex items-center gap-4 xl:gap-5">
            <Link href="/" className="text-sm font-medium transition-colors hover:text-primary whitespace-nowrap">
              Ana Sayfa
            </Link>
            <Link href="/feed" className="text-sm font-medium text-muted-foreground transition-colors hover:text-primary whitespace-nowrap">
              Akış
            </Link>
            <Link href="/events" className="text-sm font-medium text-muted-foreground transition-colors hover:text-primary whitespace-nowrap">
              Etkinlikler
            </Link>
            <Link href="/about" className="text-sm font-medium text-muted-foreground transition-colors hover:text-primary whitespace-nowrap">
              Hakkımızda
            </Link>
            <Link href="/projects" className="text-sm font-medium text-muted-foreground transition-colors hover:text-primary whitespace-nowrap">
              Projeler
            </Link>
            <Link href="/matching" className="text-sm font-medium text-muted-foreground transition-colors hover:text-primary whitespace-nowrap">
              Keşfet
            </Link>
            <Link href="/groups" className="text-sm font-medium text-muted-foreground transition-colors hover:text-primary whitespace-nowrap">
              Topluluklar
            </Link>
            <Link href="/homeworks" className="text-sm font-medium text-muted-foreground transition-colors hover:text-primary whitespace-nowrap">
              Kaynaklar
            </Link>
            <Link href="/market" className="text-sm font-medium text-muted-foreground transition-colors hover:text-primary flex items-center gap-1 whitespace-nowrap">
              <Store className="h-4 w-4 shrink-0" /> Pazar
            </Link>
            <Link href="/mentorship" className="text-sm font-medium text-muted-foreground transition-colors hover:text-primary whitespace-nowrap">
              Mentörlük
            </Link>
            {isAdmin && (
              <Link
                href="/admin"
                className="text-xs font-bold text-red-500 transition-colors hover:text-red-600 border border-red-500 rounded-md px-2 py-1 whitespace-nowrap"
              >
                Admin Paneli
              </Link>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          {user ? (
            <>
              <NotificationBell />
              <Link href="/profile" aria-label="Profilim" className="shrink-0">
                <Avatar className="h-8 w-8">
                  <AvatarImage src={`https://ui-avatars.com/api/?name=${user.email}`} alt="User" />
                  <AvatarFallback>U</AvatarFallback>
                </Avatar>
              </Link>
              <form action={signOut} className="hidden sm:block">
                <Button variant="default" size="sm" type="submit">
                  Çıkış
                </Button>
              </form>
              <ThemeToggle />
            </>
          ) : (
            <>
              <Button variant="ghost" size="sm" className="hidden sm:inline-flex" render={<Link href="/login" />}>
                Giriş Yap
              </Button>
              <Button variant="default" size="sm" render={<Link href="/register" />}>
                Kayıt Ol
              </Button>
              <ThemeToggle />
            </>
          )}
          <MobileNav isLoggedIn={Boolean(user)} userEmail={user?.email} isAdmin={isAdmin} />
        </div>
      </div>
    </nav>
  );
}
