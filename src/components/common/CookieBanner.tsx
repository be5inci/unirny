'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Cookie } from 'lucide-react';
import { Button } from '@/components/ui/button';

const COOKIE_CONSENT_KEY = 'unirny_cookie_consent';

type ConsentChoice = 'accepted' | 'essential';

export function CookieBanner() {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    try {
      const savedConsent = localStorage.getItem(COOKIE_CONSENT_KEY);
      if (!savedConsent) {
        setIsVisible(true);
      }
    } catch {
      // localStorage erişilemiyorsa banner'ı gizli tut
    }
  }, []);

  const handleConsent = (choice: ConsentChoice) => {
    try {
      localStorage.setItem(COOKIE_CONSENT_KEY, choice);
    } catch {
      // Storage yazılamasa bile banner'ı kapat
    }
    setIsVisible(false);
  };

  if (!isVisible) return null;

  return (
    <aside
      role="region"
      aria-label="Çerez bildirimi"
      className="fixed inset-x-0 bottom-0 z-50 p-3 sm:p-4 pointer-events-none animate-in fade-in slide-in-from-bottom-4 duration-300"
    >
      <div className="pointer-events-auto mx-auto max-w-5xl rounded-2xl border bg-background/95 p-4 sm:px-6 sm:py-4 shadow-lg backdrop-blur-md supports-[backdrop-filter]:bg-background/85">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Cookie className="size-4" />
            </div>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Deneyiminizi iyileştirmek ve oturum güvenliğini sağlamak için çerezleri kullanıyoruz.
              Detaylar için{' '}
              <Link
                href="/legal/cookies"
                className="font-medium text-foreground underline underline-offset-4 hover:text-primary transition-colors"
              >
                Çerez Politikamızı
              </Link>{' '}
              inceleyebilirsiniz.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleConsent('essential')}
            >
              Sadece Zorunlular
            </Button>
            <Button
              type="button"
              variant="default"
              size="sm"
              onClick={() => handleConsent('accepted')}
            >
              Kabul Et
            </Button>
          </div>
        </div>
      </div>
    </aside>
  );
}

