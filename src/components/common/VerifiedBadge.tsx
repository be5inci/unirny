'use client';

import { BadgeCheck } from 'lucide-react';
import { cn } from 'cn';
import { isAccountVerified, normalizePlatformRole } from '@/lib/reports';

export interface VerifiedBadgeProps {
  isVerified?: boolean | null;
  platformRole?: string | null;
  isAnonymous?: boolean;
  size?: 'xs' | 'sm' | 'md';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<VerifiedBadgeProps['size']>, string> = {
  xs: 'h-3.5 w-3.5',
  sm: 'h-4 w-4',
  md: 'h-5 w-5',
};

function getVerifiedTooltip(platformRole?: string | null): string {
  const normalized = normalizePlatformRole(platformRole);
  if (normalized === 'super_admin' || normalized === 'admin' || normalized === 'founder' || normalized === 'kurucu') {
    return 'Yönetici';
  }
  if (normalized === 'moderator') {
    return 'Doğrulanmış Yetkili';
  }
  return 'Doğrulanmış Hesap';
}

export function VerifiedBadge({
  isVerified,
  platformRole,
  isAnonymous = false,
  size = 'sm',
  className,
}: VerifiedBadgeProps) {
  // Anonim paylaşımlarda mavi tik kesinlikle gösterilmez
  if (isAnonymous) return null;
  if (!isAccountVerified(isVerified, platformRole)) return null;

  const label = getVerifiedTooltip(platformRole);

  return (
    <span
      title={label}
      aria-label={label}
      className={cn('inline-flex shrink-0 items-center align-middle', className)}
    >
      <BadgeCheck
        className={cn(
          SIZE_CLASSES[size],
          'text-sky-500 fill-sky-500/15 dark:text-sky-400 dark:fill-sky-400/20'
        )}
        aria-hidden="true"
      />
    </span>
  );
}
