'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { createClient } from '@/utils/supabase/client';

const SESSION_PREFIX = 'unirny_qr_scanned_';

export function PosterScanTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const url = new URL(window.location.href);
    const rawPoster = url.searchParams.get('poster');
    const posterCode = rawPoster?.trim();

    if (!posterCode) return;

    // URL'deki ?poster=... parametresini diğer parametreleri koruyarak sessizce temizle
    url.searchParams.delete('poster');
    const cleanSearch = url.searchParams.toString();
    const cleanUrl = `${url.pathname}${cleanSearch ? `?${cleanSearch}` : ''}${url.hash}`;
    window.history.replaceState(window.history.state, '', cleanUrl);

    // Aynı oturumda aynı poster için mükerrer sayımı önle
    const storageKey = `${SESSION_PREFIX}${posterCode}`;
    try {
      if (sessionStorage.getItem(storageKey)) {
        return;
      }
      sessionStorage.setItem(storageKey, new Date().toISOString());
    } catch {
      // sessionStorage erişilemiyorsa sessizce devam et
    }

    const supabase = createClient();
    void supabase
      .from('qr_scans')
      .insert({
        poster_code: posterCode,
        user_agent: typeof navigator !== 'undefined' ? navigator.userAgent : null,
      })
      .then(({ error }) => {
        if (error) {
          try {
            sessionStorage.removeItem(storageKey);
          } catch {
            // Sessizce yoksay
          }
        }
      });
  }, [pathname]);

  return null;
}
