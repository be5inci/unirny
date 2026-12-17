'use client';

import {
  Archive,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Presentation,
} from 'lucide-react';
import { cn } from 'cn';

interface FileAttachmentCardProps {
  fileUrl: string;
  fileName: string;
  className?: string;
}

function getFileVisualMeta(fileName: string) {
  const ext = fileName.split('.').pop()?.toLowerCase() || '';

  if (ext === 'pdf') {
    return {
      label: 'PDF Belgesi',
      badge: 'PDF',
      icon: FileText,
      tileClass: 'bg-rose-500/12 text-rose-600 dark:text-rose-400',
      badgeClass: 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
    };
  }
  if (ext === 'doc' || ext === 'docx') {
    return {
      label: 'Word Belgesi',
      badge: ext.toUpperCase(),
      icon: FileText,
      tileClass: 'bg-blue-500/12 text-blue-600 dark:text-blue-400',
      badgeClass: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
    };
  }
  if (ext === 'ppt' || ext === 'pptx') {
    return {
      label: 'Sunum Dosyası',
      badge: ext.toUpperCase(),
      icon: Presentation,
      tileClass: 'bg-amber-500/12 text-amber-600 dark:text-amber-400',
      badgeClass: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
    };
  }
  if (ext === 'xls' || ext === 'xlsx' || ext === 'csv') {
    return {
      label: 'Tablo Dosyası',
      badge: ext.toUpperCase(),
      icon: FileSpreadsheet,
      tileClass: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400',
      badgeClass: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
    };
  }
  if (ext === 'zip' || ext === 'rar' || ext === '7z') {
    return {
      label: 'Arşiv Dosyası',
      badge: ext.toUpperCase(),
      icon: Archive,
      tileClass: 'bg-purple-500/12 text-purple-600 dark:text-purple-400',
      badgeClass: 'bg-purple-500/10 text-purple-600 dark:text-purple-400',
    };
  }

  return {
    label: 'Ek Dosya',
    badge: ext ? ext.toUpperCase().slice(0, 6) : 'DOSYA',
    icon: FileText,
    tileClass: 'bg-primary/10 text-primary',
    badgeClass: 'bg-muted text-muted-foreground',
  };
}

export function FileAttachmentCard({
  fileUrl,
  fileName,
  className,
}: FileAttachmentCardProps) {
  const meta = getFileVisualMeta(fileName);
  const Icon = meta.icon;

  return (
    <div
      className={cn(
        'flex flex-col gap-3 rounded-2xl border border-black/5 dark:border-white/5 bg-muted/35 p-3.5 sm:flex-row sm:items-center sm:justify-between transition-colors hover:bg-muted/55',
        className
      )}
    >
      <div className="flex min-w-0 items-center gap-3">
        <div
          className={cn(
            'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl',
            meta.tileClass
          )}
        >
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0 space-y-0.5">
          <p className="truncate text-sm font-medium tracking-tight text-foreground">
            {fileName}
          </p>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span
              className={cn(
                'inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-semibold tracking-wide',
                meta.badgeClass
              )}
            >
              {meta.badge}
            </span>
            <span>{meta.label}</span>
          </div>
        </div>
      </div>

      <a
        href={fileUrl}
        target="_blank"
        rel="noopener noreferrer"
        download={fileName}
        className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-black/10 dark:border-white/10 bg-background px-3.5 text-sm font-medium shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition-all duration-150 hover:bg-muted active:scale-[0.98] w-full sm:w-auto"
      >
        <Download className="h-4 w-4" />
        <span>İndir / Aç</span>
        <ExternalLink className="h-3.5 w-3.5 opacity-60" />
      </a>
    </div>
  );
}
