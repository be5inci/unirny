'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Calendar,
  Home,
  MessageSquare,
  MessagesSquare,
  Plus,
  User,
} from 'lucide-react';

const BOTTOM_TABS = [
  { href: '/', label: 'Ana Sayfa', icon: Home },
  { href: '/feed', label: 'Akış', icon: MessageSquare },
  { href: '/forum', label: 'Forum', icon: MessagesSquare },
  { href: '/events', label: 'Etkinlik', icon: Calendar },
  { href: '/profile', label: 'Profil', icon: User },
];

export function MobileBottomBar() {
  const pathname = usePathname();
  const showForumFab = pathname === '/forum';

  return (
    <>
      {/* Forum sayfasında mobilde başparmak erişimli yüzen + Yeni Konu butonu */}
      {showForumFab && (
        <Link
          href="/forum/new"
          prefetch={true}
          className="fixed right-4 bottom-20 z-40 inline-flex h-12 items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-[0_8px_24px_-4px_color-mix(in_oklch,var(--primary)_55%,transparent),inset_0_1px_0_rgba(255,255,255,0.2)] transition-all duration-150 ease-out active:scale-[0.96] lg:hidden"
        >
          <Plus className="h-4 w-4 stroke-[2.5]" />
          <span>Yeni Konu</span>
        </Link>
      )}

      {/* Cam efektli mobil alt navigasyon barı */}
      <nav
        aria-label="Alt navigasyon"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-black/5 dark:border-white/10 bg-background/80 backdrop-blur-md supports-[backdrop-filter]:bg-background/70 lg:hidden pb-[env(safe-area-inset-bottom)]"
      >
        <div className="mx-auto grid h-16 max-w-lg grid-cols-5 items-center px-1.5">
          {BOTTOM_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive =
              tab.href === '/'
                ? pathname === '/'
                : pathname === tab.href || pathname.startsWith(`${tab.href}/`);

            return (
              <Link
                key={tab.href}
                href={tab.href}
                prefetch={true}
                className={`group flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 text-[11px] font-medium transition-all duration-150 active:scale-95 ${
                  isActive
                    ? 'text-primary font-semibold'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <span
                  className={`flex h-7 w-11 items-center justify-center rounded-full transition-colors duration-150 ${
                    isActive ? 'bg-primary/12 text-primary' : 'group-hover:bg-muted/70'
                  }`}
                >
                  <Icon className="h-[18px] w-[18px]" />
                </span>
                <span className="truncate">{tab.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
