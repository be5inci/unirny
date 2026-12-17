'use client';

import * as React from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { cn } from 'cn';

export function GroupedCard({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'overflow-hidden rounded-2xl border border-black/5 dark:border-white/8 bg-card shadow-[0_1px_3px_rgba(0,0,0,0.03)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_2px_8px_rgba(0,0,0,0.28)] divide-y divide-black/5 dark:divide-white/5',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export interface GroupedRowProps {
  icon?: React.ReactNode;
  iconClassName?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  right?: React.ReactNode;
  showChevron?: boolean;
  active?: boolean;
  href?: string;
  onClick?: () => void;
  className?: string;
}

export function GroupedRow({
  icon,
  iconClassName,
  title,
  description,
  right,
  showChevron = true,
  active = false,
  href,
  onClick,
  className,
}: GroupedRowProps) {
  const rowContent = (
    <>
      {icon && (
        <div
          className={cn(
            'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors',
            active
              ? 'bg-primary text-primary-foreground shadow-xs'
              : 'bg-muted/80 text-muted-foreground group-hover/row:bg-primary/10 group-hover/row:text-primary',
            iconClassName
          )}
        >
          {icon}
        </div>
      )}

      <div className="min-w-0 flex-1 text-left">
        <div
          className={cn(
            'truncate text-sm font-medium tracking-tight',
            active ? 'text-primary font-semibold' : 'text-foreground'
          )}
        >
          {title}
        </div>
        {description && (
          <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{description}</p>
        )}
      </div>

      {right && <div className="shrink-0">{right}</div>}

      {showChevron && (
        <ChevronRight
          className={cn(
            'h-4 w-4 shrink-0 transition-transform duration-150 group-hover/row:translate-x-0.5',
            active ? 'text-primary' : 'text-muted-foreground/60'
          )}
        />
      )}
    </>
  );

  const sharedClasses = cn(
    'group/row flex w-full min-h-[54px] items-center gap-3 px-4 py-3 transition-colors duration-150',
    active ? 'bg-primary/[0.06] dark:bg-primary/[0.12]' : 'hover:bg-muted/50 active:bg-muted/80',
    className
  );

  if (href) {
    return (
      <Link href={href} className={sharedClasses}>
        {rowContent}
      </Link>
    );
  }

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={cn(sharedClasses, 'cursor-pointer')}>
        {rowContent}
      </button>
    );
  }

  return <div className={sharedClasses}>{rowContent}</div>;
}
