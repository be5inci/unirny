'use client';

import { useEffect, useId, useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  FileText,
  KeyRound,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';

import { createClient } from '@/utils/supabase/client';
import { useIsMobile } from '@/hooks/use-is-mobile';
import {
  hasApprovedProfile,
  PROFILE_VERIFICATION_DETAILS,
  PROFILE_VERIFICATION_REASON,
} from '@/lib/profile-verification';
import { triggerHaptic } from '@/lib/confetti';
import { VerifiedBadge } from '@/components/common/VerifiedBadge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { GroupedCard, GroupedRow } from '@/components/ui/grouped-list';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer';

interface SettingsProfile {
  id: string;
  name?: string | null;
  email?: string | null;
  platform_role?: string | null;
  is_verified?: boolean | null;
  kvkk_accepted_at?: string | null;
  created_at?: string | null;
}

export default function SettingsPage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const isMobile = useIsMobile(768);
  const deleteConfirmInputId = useId();

  const [loading, setLoading] = useState(true);
  const [authUser, setAuthUser] = useState<{
    id: string;
    email?: string | null;
  } | null>(null);
  const [profile, setProfile] = useState<SettingsProfile | null>(null);

  // Profil onayı talebi
  const [hasPendingApprovalRequest, setHasPendingApprovalRequest] = useState(false);
  const [requestingApproval, setRequestingApproval] = useState(false);

  // KVKK Hesap Silme Onay Modalı
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadAccount() {
      setLoading(true);
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!active) return;

        if (!user) {
          router.replace('/login');
          return;
        }

        setAuthUser({
          id: user.id,
          email: user.email,
        });

        const [{ data: profileData }, { data: pendingRequests }] = await Promise.all([
          supabase
            .from('profiles')
            .select('id, name, email, platform_role, is_verified, kvkk_accepted_at, created_at')
            .eq('id', user.id)
            .maybeSingle(),
          supabase
            .from('reports')
            .select('id')
            .eq('reporter_id', user.id)
            .eq('target_type', 'other')
            .eq('reason', PROFILE_VERIFICATION_REASON)
            .eq('status', 'pending')
            .limit(1),
        ]);

        if (!active) return;
        setProfile((profileData as SettingsProfile | null) ?? null);
        setHasPendingApprovalRequest(Boolean(pendingRequests && pendingRequests.length > 0));
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadAccount();
    return () => {
      active = false;
    };
  }, [supabase, router]);

  const activeEmail = authUser?.email || profile?.email || '';
  const isApproved = hasApprovedProfile(profile);

  const handleRequestProfileApproval = async () => {
    if (!authUser || requestingApproval) return;
    setRequestingApproval(true);

    try {
      if (hasPendingApprovalRequest) {
        toast.info('Zaten incelemede olan bir profil onayı talebin bulunuyor.');
        return;
      }

      const { error } = await supabase.from('reports').insert({
        reporter_id: authUser.id,
        target_type: 'other',
        target_id: authUser.id,
        reason: PROFILE_VERIFICATION_REASON,
        details: PROFILE_VERIFICATION_DETAILS,
      });

      if (error) {
        toast.error('Onay talebi gönderilemedi: ' + error.message);
        return;
      }

      triggerHaptic(12);
      setHasPendingApprovalRequest(true);
      toast.success('Talebin alındı, ekibimiz en kısa sürede inceleyecek.');
    } catch {
      toast.error('Onay talebi gönderilirken beklenmeyen bir hata oluştu.');
    } finally {
      setRequestingApproval(false);
    }
  };

  const isDeleteConfirmed = deleteConfirmText.trim().toLocaleUpperCase('tr-TR') === 'SİL';

  const handleDeleteAccount = async (e: FormEvent) => {
    e.preventDefault();
    if (!isDeleteConfirmed || deletingAccount) return;

    setDeletingAccount(true);
    try {
      const response = await fetch('/api/account/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirmation: 'SİL' }),
      });

      const body = (await response.json().catch(() => null)) as
        | { success?: boolean; error?: string }
        | null;

      if (!response.ok || !body?.success) {
        toast.error(body?.error || 'Hesap silme işlemi tamamlanamadı.');
        return;
      }

      await supabase.auth.signOut().catch(() => {});
      triggerHaptic(15);
      toast.success('Hesabınız ve ilişkili kişisel verileriniz kalıcı olarak silindi.');
      setDeleteModalOpen(false);
      router.replace('/');
      router.refresh();
    } catch {
      toast.error('Hesap silinirken beklenmeyen bir hata oluştu.');
    } finally {
      setDeletingAccount(false);
    }
  };

  if (loading) {
    return (
      <div className="container mx-auto max-w-3xl px-4 py-8 space-y-5">
        <div className="h-6 w-36 animate-pulse rounded bg-muted" />
        <div className="h-44 animate-pulse rounded-2xl bg-muted/60" />
        <div className="h-44 animate-pulse rounded-2xl bg-muted/60" />
      </div>
    );
  }

  const deleteConfirmBody = (
    <form onSubmit={handleDeleteAccount} className="space-y-4">
      <div className="flex items-start gap-3 rounded-2xl border border-destructive/30 bg-destructive/10 p-3.5 text-sm">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" aria-hidden="true" />
        <div className="space-y-1">
          <p className="font-semibold text-destructive">Bu işlem geri alınamaz!</p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Profiliniz, gönderileriniz, forum konularınız, mesajlarınız, yüklediğiniz görseller ve
            kimlik kaydınız KVKK kapsamında kalıcı olarak silinecektir.
          </p>
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor={deleteConfirmInputId} className="block text-sm font-medium text-foreground">
          Devam etmek için aşağıya <strong className="font-bold text-destructive">SİL</strong> yazın:
        </label>
        <Input
          id={deleteConfirmInputId}
          value={deleteConfirmText}
          onChange={(e) => setDeleteConfirmText(e.target.value)}
          placeholder="SİL"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          disabled={deletingAccount}
          className="h-11 rounded-xl text-base sm:text-sm"
        />
      </div>

      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="outline"
          disabled={deletingAccount}
          onClick={() => {
            setDeleteModalOpen(false);
            setDeleteConfirmText('');
          }}
          className="min-h-11 sm:min-h-9"
        >
          Vazgeç
        </Button>
        <Button
          type="submit"
          variant="destructive"
          disabled={!isDeleteConfirmed || deletingAccount}
          className="min-h-11 sm:min-h-9 gap-1.5 bg-destructive text-white hover:bg-destructive/90"
        >
          {deletingAccount ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Siliniyor...
            </>
          ) : (
            <>
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Hesabımı Kalıcı Olarak Sil
            </>
          )}
        </Button>
      </div>
    </form>
  );

  return (
    <div className="container mx-auto max-w-3xl px-4 py-8 space-y-6">
      <div className="space-y-2">
        <Link
          href="/profile"
          className="inline-flex items-center gap-1.5 rounded-xl px-2 py-1.5 text-sm text-muted-foreground hover:bg-muted/70 hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Profile Dön
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Hesap Ayarları</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Profil onay durumunuzu, gizlilik tercihlerinizi ve KVKK hesap haklarınızı yönetin.
            </p>
          </div>
          <Badge
            variant="outline"
            className={`rounded-full gap-1.5 px-3 py-1 ${
              isApproved
                ? 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300'
                : 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300'
            }`}
          >
            {isApproved ? (
              <>
                <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Onaylı Profil
              </>
            ) : (
              <>
                <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                Onay Bekliyor
              </>
            )}
          </Badge>
        </div>
      </div>

      {/* 1. Hesap Özeti */}
      <Card className="rounded-2xl">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-1.5 text-lg tracking-tight">
            <span>{profile?.name || 'Unirny Üyesi'}</span>
            <VerifiedBadge
              isVerified={profile?.is_verified}
              platformRole={profile?.platform_role}
              size="sm"
            />
          </CardTitle>
          <CardDescription>{activeEmail || 'E-posta bilgisi yok'}</CardDescription>
        </CardHeader>
      </Card>

      {/* 2. Profil Onayı (Mavi Tik) */}
      <Card id="profile-verification" className="rounded-2xl scroll-mt-24">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg tracking-tight">
            <BadgeCheck className="h-5 w-5 text-sky-500" aria-hidden="true" />
            <span>Profil Onayı (Mavi Tik)</span>
          </CardTitle>
          <CardDescription>
            Güvenli bir topluluk için 2. el pazar ilanı ve buluşma oluşturmadan önce profilinin
            ekibimiz tarafından onaylanmış olması gerekiyor.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {isApproved ? (
            <div className="flex items-center gap-3 rounded-2xl border border-emerald-500/25 bg-emerald-500/10 p-4 text-sm text-emerald-800 dark:text-emerald-200">
              <BadgeCheck className="h-5 w-5 shrink-0 text-sky-500" aria-hidden="true" />
              <div>
                <p className="font-semibold">Profilin onaylı durumda</p>
                <p className="text-xs opacity-90">
                  2. el pazar ilanı verebilir ve yeni kampüs buluşmaları oluşturabilirsin.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="rounded-2xl border border-amber-500/25 bg-amber-500/10 p-3.5 text-xs leading-relaxed text-amber-800 dark:text-amber-200">
                {hasPendingApprovalRequest
                  ? 'Profil onayı talebin alındı ve ekibimizin inceleme listesinde bulunuyor. Onaylandığında Mavi Tik rozetin ve ilan/buluşma oluşturma yetkin otomatik açılacaktır.'
                  : 'Profilin henüz onaylanmamış. Onay talebi göndererek ekibimizin profilini inceleyip Mavi Tik vermesini isteyebilirsin.'}
              </div>
              <Button
                type="button"
                disabled={requestingApproval || hasPendingApprovalRequest}
                onClick={() => void handleRequestProfileApproval()}
                className="gap-2"
              >
                {requestingApproval ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <BadgeCheck className="h-4 w-4" aria-hidden="true" />
                )}
                {hasPendingApprovalRequest ? 'Onay Talebin İnceleniyor' : 'Onay Talep Et'}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 3. Güvenlik & KVKK Belgeleri */}
      <section className="space-y-2.5">
        <h2 className="px-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Güvenlik &amp; KVKK
        </h2>
        <GroupedCard>
          <GroupedRow
            icon={<KeyRound className="h-4 w-4" />}
            title="Şifre Sıfırlama"
            description="E-posta adresinize şifre yenileme bağlantısı gönderin"
            href="/forgot-password"
          />
          <GroupedRow
            icon={<ShieldCheck className="h-4 w-4" />}
            title="KVKK Aydınlatma Metni"
            description="6698 sayılı KVKK kapsamındaki haklarınızı inceleyin"
            href="/legal/kvkk"
          />
          <GroupedRow
            icon={<FileText className="h-4 w-4" />}
            title="Gizlilik Politikası ve Kullanım Koşulları"
            description="Veri saklama ve silme politikalarımız"
            href="/legal/privacy"
          />
        </GroupedCard>
      </section>

      {/* 4. KVKK Otomatik Hesap Silme */}
      <Card className="rounded-2xl border-destructive/30 bg-destructive/[0.03]">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg tracking-tight text-destructive">
            <Trash2 className="h-5 w-5" aria-hidden="true" />
            <span>Hesabımı Kalıcı Olarak Sil</span>
          </CardTitle>
          <CardDescription>
            KVKK Madde 7 kapsamında hesabınızı ve Unirny üzerindeki tüm kişisel verilerinizi kalıcı
            olarak silebilirsiniz. Silinen veriler geri getirilemez.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            type="button"
            variant="destructive"
            onClick={() => {
              setDeleteConfirmText('');
              setDeleteModalOpen(true);
            }}
            className="gap-2 bg-destructive text-white hover:bg-destructive/90"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Hesabımı Kalıcı Olarak Sil
          </Button>
        </CardContent>
      </Card>

      {/* Onay Modalı / Mobil Drawer */}
      {isMobile ? (
        <Drawer
          open={deleteModalOpen}
          onOpenChange={(open) => {
            if (!deletingAccount) setDeleteModalOpen(open);
          }}
        >
          <DrawerContent>
            <DrawerHeader>
              <DrawerTitle className="text-destructive">Hesabı Kalıcı Olarak Sil</DrawerTitle>
              <DrawerDescription>
                Bu işlemi onaylamak için aşağıya SİL yazın.
              </DrawerDescription>
            </DrawerHeader>
            {deleteConfirmBody}
          </DrawerContent>
        </Drawer>
      ) : (
        <Dialog
          open={deleteModalOpen}
          onOpenChange={(open) => {
            if (!deletingAccount) setDeleteModalOpen(open);
          }}
        >
          <DialogContent className="rounded-2xl border-destructive/25 sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="tracking-tight text-destructive">
                Hesabı Kalıcı Olarak Sil
              </DialogTitle>
              <DialogDescription>
                Bu işlemi onaylamak için aşağıya SİL yazın.
              </DialogDescription>
            </DialogHeader>
            {deleteConfirmBody}
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
