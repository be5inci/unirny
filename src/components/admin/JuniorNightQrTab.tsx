'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  BarChart3,
  Copy,
  Download,
  FileDown,
  Loader2,
  Plus,
  QrCode,
  RefreshCw,
  RotateCcw,
  Trash2,
  Trophy,
} from 'lucide-react';
import { toast } from 'sonner';

import { createClient } from '@/utils/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

type QrScanRow = {
  id?: string | number;
  poster_code: string;
  user_agent?: string | null;
  created_at?: string | null;
  scanned_at?: string | null;
};

type PosterItem = {
  code: string;
  label: string;
  isCustom?: boolean;
};

const DEFAULT_POSTERS: PosterItem[] = Array.from({ length: 12 }, (_, idx) => ({
  code: `poster-${idx + 1}`,
  label: `Junior Night Poster #${idx + 1}`,
}));

const DEFAULT_BASE_URL = 'https://unirny.com';

function sanitizePosterCode(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-_ğüşıöç]/gi, '');
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = String(value ?? '');
  if (/[",\n\r;]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function JuniorNightQrTab() {
  const supabase = useMemo(() => createClient(), []);
  const canvasRefs = useRef<Record<string, HTMLCanvasElement | null>>({});

  const [baseUrl, setBaseUrl] = useState<string>(DEFAULT_BASE_URL);
  const [posters, setPosters] = useState<PosterItem[]>(DEFAULT_POSTERS);
  const [customCode, setCustomCode] = useState('');
  const [customLabel, setCustomLabel] = useState('');

  const [scans, setScans] = useState<QrScanRow[]>([]);
  const [loadingScans, setLoadingScans] = useState(true);
  const [scanError, setScanError] = useState<string | null>(null);
  const [isResetting, setIsResetting] = useState(false);
  const [resetDialogOpen, setResetDialogOpen] = useState(false);

  const fetchScans = useCallback(async () => {
    setLoadingScans(true);
    setScanError(null);
    try {
      const { data, error } = await supabase
        .from('qr_scans')
        .select('*');

      if (error) {
        setScanError(error.message);
        return;
      }

      setScans((data || []) as QrScanRow[]);
    } catch (err: any) {
      setScanError(err?.message || 'Tarama verileri yüklenemedi.');
    } finally {
      setLoadingScans(false);
    }
  }, [supabase]);

  useEffect(() => {
    fetchScans();

    // Yeni QR taramalarını canlı olarak dinle
    const channel = supabase
      .channel('qr_scans_live')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'qr_scans' },
        (payload) => {
          const newScan = payload.new as QrScanRow;
          if (newScan?.poster_code) {
            setScans((prev) => [newScan, ...prev]);
          }
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [fetchScans, supabase]);

  const normalizedBaseUrl = useMemo(() => {
    const trimmed = baseUrl.trim().replace(/\/+$/, '');
    return trimmed || DEFAULT_BASE_URL;
  }, [baseUrl]);

  const buildPosterUrl = useCallback(
    (code: string) => {
      const separator = normalizedBaseUrl.includes('?') ? '&' : '?';
      return `${normalizedBaseUrl}${separator}poster=${encodeURIComponent(code)}`;
    },
    [normalizedBaseUrl]
  );

  // Poster bazlı tarama istatistikleri (en çok okutulandan aza sıralı)
  const posterStats = useMemo(() => {
    const map = new Map<
      string,
      { poster_code: string; label: string; count: number; lastScanAt: string | null }
    >();

    posters.forEach((p) => {
      map.set(p.code, {
        poster_code: p.code,
        label: p.label,
        count: 0,
        lastScanAt: null,
      });
    });

    scans.forEach((scan) => {
      const code = scan.poster_code?.trim();
      if (!code) return;
      const scanTime = scan.created_at || scan.scanned_at || null;
      const existing = map.get(code);
      if (existing) {
        existing.count += 1;
        if (
          scanTime &&
          (!existing.lastScanAt || new Date(scanTime).getTime() > new Date(existing.lastScanAt).getTime())
        ) {
          existing.lastScanAt = scanTime;
        }
      } else {
        map.set(code, {
          poster_code: code,
          label: code,
          count: 1,
          lastScanAt: scanTime,
        });
      }
    });

    return Array.from(map.values()).sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return a.poster_code.localeCompare(b.poster_code, 'tr', { numeric: true });
    });
  }, [posters, scans]);

  const countByPoster = useMemo(() => {
    const record: Record<string, number> = {};
    posterStats.forEach((item) => {
      record[item.poster_code] = item.count;
    });
    return record;
  }, [posterStats]);

  const totalScans = scans.length;
  const activePosterCount = posterStats.filter((s) => s.count > 0).length;
  const topPoster = posterStats.find((s) => s.count > 0) || null;
  const maxScanCount = Math.max(1, ...posterStats.map((s) => s.count));

  const handleAddCustomPoster = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizePosterCode(customCode);
    if (!cleaned) {
      toast.error('Lütfen geçerli bir poster kodu girin (örn: kantin-giris).');
      return;
    }
    if (posters.some((p) => p.code === cleaned)) {
      toast.error(`"${cleaned}" kodlu poster zaten listede mevcut.`);
      return;
    }

    setPosters((prev) => [
      ...prev,
      {
        code: cleaned,
        label: customLabel.trim() || `Özel Poster (${cleaned})`,
        isCustom: true,
      },
    ]);
    setCustomCode('');
    setCustomLabel('');
    toast.success(`"${cleaned}" posteri QR listesine eklendi.`);
  };

  const handleRemoveCustomPoster = (code: string) => {
    setPosters((prev) => prev.filter((p) => p.code !== code));
  };

  const handleDownloadPng = (code: string) => {
    const canvas = canvasRefs.current[code];
    if (!canvas) {
      toast.error('QR kod görüntüsü hazırlanamadı.');
      return;
    }

    try {
      const pngUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = pngUrl;
      link.download = `unirny-junior-night-${code}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast.success(`${code} QR kodu PNG olarak indirildi.`);
    } catch {
      toast.error('PNG indirme sırasında bir hata oluştu.');
    }
  };

  const handleCopyUrl = async (code: string) => {
    const targetUrl = buildPosterUrl(code);
    try {
      await navigator.clipboard.writeText(targetUrl);
      toast.success('Poster bağlantısı kopyalandı.');
    } catch {
      toast.error('Bağlantı kopyalanamadı.');
    }
  };

  const handleExportCsv = () => {
    if (totalScans === 0) {
      toast.error('Dışa aktarılacak tarama kaydı bulunmuyor.');
      return;
    }

    try {
      const headers = ['Sıra', 'Poster Kodu', 'Açıklama', 'Tarama Sayısı', 'Oran (%)', 'Son Tarama'];
      const summaryRows = posterStats.map((stat, idx) => {
        const share = totalScans > 0 ? Math.round((stat.count / totalScans) * 100) : 0;
        const formattedDate = stat.lastScanAt
          ? new Date(stat.lastScanAt).toLocaleString('tr-TR')
          : '-';
        return [
          idx + 1,
          stat.poster_code,
          stat.label,
          stat.count,
          `${share}%`,
          formattedDate,
        ].map(escapeCsvCell).join(',');
      });

      const totalRow = ['', 'TOPLAM', '', totalScans, '100%', ''].map(escapeCsvCell).join(',');

      const detailHeaders = ['Kayıt ID', 'Poster Kodu', 'Tarama Zamanı', 'Tarayıcı (User Agent)'];
      const detailRows = scans.map((scan) => {
        const scanTime = scan.created_at || scan.scanned_at;
        return [
          scan.id ?? '',
          scan.poster_code ?? '',
          scanTime ? new Date(scanTime).toLocaleString('tr-TR') : '',
          scan.user_agent ?? '',
        ].map(escapeCsvCell).join(',');
      });

      const csvContent = [
        '\uFEFF' + headers.map(escapeCsvCell).join(','),
        ...summaryRows,
        totalRow,
        '',
        detailHeaders.map(escapeCsvCell).join(','),
        ...detailRows,
      ].join('\r\n');

      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const dateStamp = new Date().toISOString().slice(0, 10);
      const link = document.createElement('a');
      link.href = url;
      link.download = `unirny-qr-taramalari-${dateStamp}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      toast.success('Tarama istatistikleri CSV olarak indirildi.');
    } catch {
      toast.error('CSV dışa aktarma sırasında bir hata oluştu.');
    }
  };

  const handleResetScans = async () => {
    if (isResetting) return;

    const previousScans = scans;
    setResetDialogOpen(false);
    setIsResetting(true);
    setScanError(null);

    // Optimistic UI: Tüm tarama sayılarını ve grafiği anında sıfırla
    setScans([]);

    try {
      const { error } = await supabase
        .from('qr_scans')
        .delete()
        .not('id', 'is', null);

      if (error) {
        setScans(previousScans);
        toast.error('Tarama verileri sıfırlanamadı: ' + error.message);
        return;
      }

      toast.success('Tüm tarama istatistikleri sıfırlandı');
    } catch (err: any) {
      setScans(previousScans);
      toast.error('Sıfırlama sırasında hata oluştu: ' + (err?.message || 'Bilinmeyen hata'));
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Özet İstatistik Kartları */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <QrCode className="w-4 h-4 text-primary" />
              Toplam QR Tarama
            </CardDescription>
            <CardTitle className="text-3xl font-bold">{totalScans}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Tüm Junior Night posterlerinden gelen benzersiz oturum taramaları
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <BarChart3 className="w-4 h-4 text-emerald-500" />
              Aktif Poster Sayısı
            </CardDescription>
            <CardTitle className="text-3xl font-bold">
              {activePosterCount} <span className="text-base font-normal text-muted-foreground">/ {posterStats.length}</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            En az 1 kez okutulmuş poster adedi
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <Trophy className="w-4 h-4 text-amber-500" />
              En Çok Okutulan Poster
            </CardDescription>
            <CardTitle className="text-2xl font-bold truncate">
              {topPoster ? topPoster.poster_code : 'Henüz veri yok'}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {topPoster ? `${topPoster.count} tarama ile lider` : 'İlk tarama bekleniyor'}
          </CardContent>
        </Card>
      </div>

      {/* Canlı Tarama Grafiği ve Sıralı Tablo */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-primary" />
              Canlı Poster Tarama Performansı
            </CardTitle>
            <CardDescription>
              <code>qr_scans</code> tablosundan canlı çekilen poster bazlı tarama sıralaması ve grafik dağılımı.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleExportCsv}
              disabled={loadingScans || totalScans === 0}
            >
              <FileDown className="w-4 h-4 mr-1.5" />
              CSV İndir
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={fetchScans}
              disabled={loadingScans || isResetting}
            >
              {loadingScans ? (
                <Loader2 className="w-4 h-4 animate-spin mr-1.5" />
              ) : (
                <RefreshCw className="w-4 h-4 mr-1.5" />
              )}
              Verileri Yenile
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => setResetDialogOpen(true)}
              disabled={isResetting || loadingScans || totalScans === 0}
            >
              {isResetting ? (
                <Loader2 className="w-4 h-4 animate-spin mr-1.5" />
              ) : (
                <RotateCcw className="w-4 h-4 mr-1.5" />
              )}
              Tüm Taramaları Sıfırla
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {scanError && (
            <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
              <code>qr_scans</code> verileri alınırken hata oluştu: {scanError}
            </div>
          )}

          {/* Çubuk Grafik */}
          <div className="h-[280px] w-full rounded-xl border bg-muted/20 p-3">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={posterStats}
                margin={{ top: 10, right: 16, left: -12, bottom: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                <XAxis
                  dataKey="poster_code"
                  tick={{ fontSize: 11 }}
                  angle={-25}
                  textAnchor="end"
                  height={50}
                />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip
                  formatter={(value: any) => [`${value} tarama`, 'Okutma']}
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid var(--border)',
                    backgroundColor: 'var(--card)',
                    color: 'var(--foreground)',
                    fontSize: '12px',
                  }}
                />
                <Bar
                  dataKey="count"
                  name="Tarama"
                  fill="var(--primary)"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Sıralı Tablo */}
          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full text-sm text-left">
              <thead className="bg-muted/60 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 w-14">Sıra</th>
                  <th className="px-4 py-3">Poster Kodu</th>
                  <th className="px-4 py-3">Dağılım</th>
                  <th className="px-4 py-3 text-right">Tarama</th>
                  <th className="px-4 py-3 text-right">Oran</th>
                  <th className="px-4 py-3 text-right">Son Tarama</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {posterStats.map((stat, index) => {
                  const share = totalScans > 0 ? Math.round((stat.count / totalScans) * 100) : 0;
                  const barWidth = stat.count > 0 ? Math.max(6, Math.round((stat.count / maxScanCount) * 100)) : 0;

                  return (
                    <tr key={stat.poster_code} className="hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3 font-semibold text-muted-foreground">
                        #{index + 1}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-foreground">{stat.poster_code}</div>
                        {stat.label !== stat.poster_code && (
                          <div className="text-xs text-muted-foreground">{stat.label}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 min-w-[140px]">
                        <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                          <div
                            className="h-full rounded-full bg-primary transition-all duration-300"
                            style={{ width: `${barWidth}%` }}
                          />
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Badge variant={stat.count > 0 ? 'default' : 'secondary'}>
                          {stat.count}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right text-muted-foreground">
                        %{share}
                      </td>
                      <td className="px-4 py-3 text-right text-xs text-muted-foreground whitespace-nowrap">
                        {stat.lastScanAt
                          ? new Date(stat.lastScanAt).toLocaleString('tr-TR', {
                              day: '2-digit',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* QR Kod Ayarları & Özel Poster Ekleme */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <QrCode className="w-5 h-5 text-primary" />
            Junior Night QR Kod Üretici (12 Poster + Özel Kodlar)
          </CardTitle>
          <CardDescription>
            Her poster için benzersiz <code>?poster=...</code> bağlantılı yüksek çözünürlüklü (512×512 PNG) QR kodları oluşturun ve indirin.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 p-4 rounded-xl border bg-muted/20">
            <div className="space-y-2">
              <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Hedef Sayfa URL&apos;si
              </label>
              <div className="flex gap-2">
                <Input
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  placeholder="https://unirny.com"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="shrink-0"
                  onClick={() => {
                    if (typeof window !== 'undefined') {
                      setBaseUrl(window.location.origin);
                    }
                  }}
                >
                  Mevcut Site
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Örnek çıktı: <code>{buildPosterUrl('poster-1')}</code>
              </p>
            </div>

            <form onSubmit={handleAddCustomPoster} className="space-y-2">
              <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Özel Poster Kodu Ekle
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <Input
                  value={customCode}
                  onChange={(e) => setCustomCode(e.target.value)}
                  placeholder="Kod (örn: kantin-giris)"
                />
                <Input
                  value={customLabel}
                  onChange={(e) => setCustomLabel(e.target.value)}
                  placeholder="Açıklama (opsiyonel)"
                />
                <Button type="submit" size="sm" className="shrink-0">
                  <Plus className="w-4 h-4 mr-1" />
                  Ekle
                </Button>
              </div>
            </form>
          </div>

          {/* 12+ Poster QR Kartları */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {posters.map((poster) => {
              const targetUrl = buildPosterUrl(poster.code);
              const scanCount = countByPoster[poster.code] || 0;

              return (
                <Card key={poster.code} className="flex flex-col justify-between overflow-hidden">
                  <CardHeader className="p-4 pb-2 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="outline" className="font-mono text-xs">
                        {poster.code}
                      </Badge>
                      <div className="flex items-center gap-1.5">
                        <Badge variant={scanCount > 0 ? 'default' : 'secondary'} className="text-[11px]">
                          {scanCount} tarama
                        </Badge>
                        {poster.isCustom && (
                          <button
                            type="button"
                            onClick={() => handleRemoveCustomPoster(poster.code)}
                            className="text-muted-foreground hover:text-destructive transition-colors p-0.5"
                            title="Özel posteri listeden kaldır"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground truncate" title={poster.label}>
                      {poster.label}
                    </p>
                  </CardHeader>

                  <CardContent className="p-4 pt-2 flex flex-col items-center gap-3">
                    <div className="rounded-xl border bg-white p-3 shadow-xs">
                      <QRCodeCanvas
                        ref={(el) => {
                          canvasRefs.current[poster.code] = el;
                        }}
                        value={targetUrl}
                        size={512}
                        level="H"
                        marginSize={4}
                        bgColor="#ffffff"
                        fgColor="#000000"
                        style={{ width: '156px', height: '156px' }}
                      />
                    </div>

                    <p
                      className="text-[11px] text-muted-foreground text-center break-all line-clamp-1 w-full"
                      title={targetUrl}
                    >
                      {targetUrl}
                    </p>

                    <div className="flex items-center gap-2 w-full">
                      <Button
                        type="button"
                        size="sm"
                        className="flex-1 text-xs"
                        onClick={() => handleDownloadPng(poster.code)}
                      >
                        <Download className="w-3.5 h-3.5 mr-1.5" />
                        PNG İndir
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="h-8 w-8 shrink-0"
                        onClick={() => handleCopyUrl(poster.code)}
                        title="Bağlantıyı Kopyala"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Tüm Taramaları Sıfırlama Onay Modalı */}
      <Dialog open={resetDialogOpen} onOpenChange={setResetDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="w-5 h-5" />
              Tüm Tarama İstatistiklerini Sıfırla
            </DialogTitle>
            <DialogDescription className="pt-1 leading-relaxed">
              <code>qr_scans</code> tablosundaki toplam <strong>{totalScans}</strong> tarama kaydı
              kalıcı olarak silinecektir. Bu işlem geri alınamaz. Yeni bir etkinliğe geçmeden önce
              eski verileri CSV olarak arşivlemeniz önerilir.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex flex-col-reverse sm:flex-row sm:justify-between gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleExportCsv}
              disabled={totalScans === 0}
            >
              <FileDown className="w-4 h-4 mr-1.5" />
              Önce CSV İndir
            </Button>
            <div className="flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setResetDialogOpen(false)}
                disabled={isResetting}
              >
                İptal
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={handleResetScans}
                disabled={isResetting}
              >
                {isResetting ? (
                  <Loader2 className="w-4 h-4 animate-spin mr-1.5" />
                ) : (
                  <Trash2 className="w-4 h-4 mr-1.5" />
                )}
                Evet, Tümünü Sıfırla
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
