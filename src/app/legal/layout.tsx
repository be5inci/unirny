'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ShieldCheck, FileText, Lock, Cookie, ArrowLeft } from 'lucide-react';

const legalLinks = [
  { href: '/legal/kvkk', label: 'KVKK Aydınlatma Metni', icon: ShieldCheck },
  { href: '/legal/terms', label: 'Kullanım Koşulları', icon: FileText },
  { href: '/legal/privacy', label: 'Gizlilik Politikası', icon: Lock },
  { href: '/legal/cookies', label: 'Çerez Politikası', icon: Cookie },
];

export default function LegalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <div className="container mx-auto px-4 py-12 max-w-5xl">
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors w-fit"
        >
          <ArrowLeft className="size-4" />
          Ana Sayfaya Dön
        </Link>
        <p className="text-xs text-muted-foreground">
          unirny.com • Yasal Bilgilendirme Merkezi
        </p>
      </div>

      <nav
        aria-label="Yasal dokümanlar"
        className="mb-8 flex flex-wrap gap-2 border-b pb-4"
      >
        {legalLinks.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? 'page' : undefined}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-primary text-primary-foreground shadow-xs'
                  : 'bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground'
              }`}
            >
              <Icon className="size-4 shrink-0" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <article className="rounded-2xl border bg-card p-6 sm:p-10 shadow-xs space-y-8">
        {children}
      </article>
    </div>
  );
}

