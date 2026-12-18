'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ExternalLink,
  Loader2,
  Lock,
  MessagesSquare,
  Pin,
  PinOff,
  RefreshCw,
  Search,
  Trash2,
  Unlock,
} from 'lucide-react';
import { toast } from 'sonner';

import { createClient } from '@/utils/supabase/client';
import { triggerHaptic } from '@/lib/confetti';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface ModerationThreadRow {
  id: string;
  title: string;
  content: string;
  is_anonymous: boolean;
  is_pinned: boolean;
  is_locked: boolean;
  created_at: string;
}

export function AdminForumModerationCard() {
  const supabase = useMemo(() => createClient(), []);
  const [threads, setThreads] = useState<ModerationThreadRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const fetchThreads = useCallback(
    async (silent = false) => {
      if (silent) setRefreshing(true);
      else setLoading(true);

      try {
        const { data, error } = await supabase
          .from('forum_threads')
          .select('id, title, content, is_anonymous, is_pinned, is_locked, created_at')
          .order('is_pinned', { ascending: false })
          .order('created_at', { ascending: false })
          .limit(50);

        if (error) {
          toast.error('Forum konuları yüklenemedi: ' + error.message);
          return;
        }
        setThreads((data || []) as ModerationThreadRow[]);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [supabase]
  );

  useEffect(() => {
    void fetchThreads(false);
  }, [fetchThreads]);

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('tr-TR');
    if (!q) return threads;
    return threads.filter(
      (t) =>
        t.title.toLocaleLowerCase('tr-TR').includes(q) ||
        t.content.toLocaleLowerCase('tr-TR').includes(q)
    );
  }, [threads, query]);

  const handleTogglePin = async (thread: ModerationThreadRow) => {
    setBusyId(thread.id);
    const nextPinned = !thread.is_pinned;
    try {
      const { error } = await supabase
        .from('forum_threads')
        .update({ is_pinned: nextPinned })
        .eq('id', thread.id);

      if (error) {
        toast.error('Sabitleme güncellenemedi: ' + error.message);
        return;
      }

      triggerHaptic(8);
      setThreads((prev) =>
        prev.map((t) => (t.id === thread.id ? { ...t, is_pinned: nextPinned } : t))
      );
      toast.success(nextPinned ? 'Konu sabitlendi.' : 'Sabitleme kaldırıldı.');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleLock = async (thread: ModerationThreadRow) => {
    setBusyId(thread.id);
    const nextLocked = !thread.is_locked;
    try {
      const { error } = await supabase
        .from('forum_threads')
        .update({ is_locked: nextLocked })
        .eq('id', thread.id);

      if (error) {
        toast.error('Kilit durumu güncellenemedi: ' + error.message);
        return;
      }

      triggerHaptic(8);
      setThreads((prev) =>
        prev.map((t) => (t.id === thread.id ? { ...t, is_locked: nextLocked } : t))
      );
      toast.success(nextLocked ? 'Konu kilitlendi.' : 'Konunun kilidi açıldı.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteThread = async (thread: ModerationThreadRow) => {
    if (!window.confirm(`"${thread.title}" konusunu ve tüm yanıtlarını kalıcı olarak silmek istediğinize emin misiniz?`)) {
      return;
    }

    setBusyId(thread.id);
    try {
      const { error } = await supabase.from('forum_threads').delete().eq('id', thread.id);
      if (error) {
        toast.error('Konu silinemedi: ' + error.message);
        return;
      }

      triggerHaptic(12);
      setThreads((prev) => prev.filter((t) => t.id !== thread.id));
      toast.success('Forum konusu silindi.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Card className="rounded-2xl">
      <CardHeader className="space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 tracking-tight">
              <MessagesSquare className="h-5 w-5 text-primary" aria-hidden="true" />
              <span>Forum Konu Moderasyonu</span>
            </CardTitle>
            <CardDescription className="mt-1">
              Forum konularını sabitleyin, kilitleyin veya topluluk kurallarına aykırı içerikleri kaldırın.
            </CardDescription>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void fetchThreads(true)}
            disabled={refreshing || loading}
            className="w-fit gap-1.5"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            Yenile
          </Button>
        </div>

        <div className="relative">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Forum başlığı veya içerikte ara..."
            className="h-10 rounded-xl pl-10 text-sm"
          />
        </div>
      </CardHeader>

      <CardContent>
        {loading ? (
          <div className="flex items-center justify-center py-10 text-sm text-muted-foreground gap-2">
            <Loader2 className="h-4 w-4 animate-spin" />
            Forum konuları yükleniyor...
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-black/10 dark:border-white/10 py-10 text-center text-sm text-muted-foreground">
            Eşleşen forum konusu bulunmuyor.
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((thread) => {
              const isBusy = busyId === thread.id;
              return (
                <div
                  key={thread.id}
                  className="flex flex-col gap-3 rounded-2xl border border-black/6 dark:border-white/10 bg-card p-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {thread.is_pinned && (
                        <Badge
                          variant="secondary"
                          className="gap-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300"
                        >
                          <Pin className="h-3 w-3" aria-hidden="true" />
                          Sabit
                        </Badge>
                      )}
                      {thread.is_locked && (
                        <Badge variant="outline" className="gap-1 rounded-full text-muted-foreground">
                          <Lock className="h-3 w-3" aria-hidden="true" />
                          Kilitli
                        </Badge>
                      )}
                      <Link
                        href={`/forum/${thread.id}`}
                        className="font-semibold text-sm tracking-tight text-foreground hover:text-primary transition-colors line-clamp-1"
                      >
                        {thread.title}
                      </Link>
                    </div>
                    <p className="line-clamp-1 text-xs text-muted-foreground">{thread.content}</p>
                    <p className="text-[11px] text-muted-foreground tabular-nums">
                      {new Date(thread.created_at).toLocaleString('tr-TR', {
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <Button
                      size="xs"
                      variant="outline"
                      render={<Link href={`/forum/${thread.id}`} />}
                      className="gap-1"
                    >
                      Aç
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      size="xs"
                      variant={thread.is_pinned ? 'secondary' : 'outline'}
                      disabled={isBusy}
                      onClick={() => void handleTogglePin(thread)}
                      className="gap-1"
                    >
                      {thread.is_pinned ? (
                        <>
                          <PinOff className="h-3 w-3" aria-hidden="true" />
                          Sabiti Kaldır
                        </>
                      ) : (
                        <>
                          <Pin className="h-3 w-3" aria-hidden="true" />
                          Sabitle
                        </>
                      )}
                    </Button>
                    <Button
                      type="button"
                      size="xs"
                      variant={thread.is_locked ? 'secondary' : 'outline'}
                      disabled={isBusy}
                      onClick={() => void handleToggleLock(thread)}
                      className="gap-1"
                    >
                      {thread.is_locked ? (
                        <>
                          <Unlock className="h-3 w-3" aria-hidden="true" />
                          Kilidi Aç
                        </>
                      ) : (
                        <>
                          <Lock className="h-3 w-3" aria-hidden="true" />
                          Kilitle
                        </>
                      )}
                    </Button>
                    <Button
                      type="button"
                      size="xs"
                      variant="ghost"
                      disabled={isBusy}
                      onClick={() => void handleDeleteThread(thread)}
                      className="gap-1 text-destructive hover:bg-destructive/10 hover:text-destructive"
                    >
                      {isBusy ? (
                        <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                      ) : (
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                      )}
                      Sil
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
