'use client';

import dynamic from 'next/dynamic';

const PosterScanTracker = dynamic(
  () => import('@/components/common/PosterScanTracker').then((mod) => mod.PosterScanTracker),
  { ssr: false }
);

const CookieBanner = dynamic(
  () => import('@/components/common/CookieBanner').then((mod) => mod.CookieBanner),
  { ssr: false }
);

export function ClientUtilities() {
  return (
    <>
      <PosterScanTracker />
      <CookieBanner />
    </>
  );
}
