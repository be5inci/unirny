'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { BadgeCheck, Loader2, ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';

import { createClient } from '@/utils/supabase/client';
import { useIsMobile } from '@/hooks/use-is-mobile';
import { triggerHaptic } from '@/lib/confetti';
import {
  PROFILE_VERIFICATION_DETAILS,
  PROFILE_VERIFICATION_REASON,
} from '@/lib/profile-verification';
import { Button } from '@/components/ui/button';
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

interface ProfileVerificationModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ProfileVerificationModal({
  open,
  onOpenChange,
}: ProfileVerificationModalProps) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const isMobile = useIsMobile(768);
  const [submitting, setSubmitting] = useState(false);

  const handleRequestApproval = async () => {
    if (submitting) return;
    setSubmitting(true);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        onOpenChange(false);
        toast.info('Onay talebi göndermek için giriş yapmalısınız.');
        router.push('/login');
        return;
      }

      // Bekleyen mevcut bir profil onay talebi varsa tekrar oluşturma
      const { data: existingPending } = await supabase
        .from('reports')
        .select('id')
        .eq('reporter_id', user.id)
        .eq('target_type', 'other')
        .eq('reason', PROFILE_VERIFICATION_REASON)
        .eq('status', 'pending')
        .limit(1);

      if (existingPending && existingPending.length > 0) {
        toast.info('Zaten incelemede olan bir profil onayı talebin bulunuyor.');
        onOpenChange(false);
        return;
      }

      const { error } = await supabase.from('reports').insert({
        reporter_id: user.id,
        target_type: 'other',
        target_id: user.id,
        reason: PROFILE_VERIFICATION_REASON,
        details: PROFILE_VERIFICATION_DETAILS,
      });

      if (error) {
        toast.error('Onay talebi gönderilemedi: ' + error.message);
        return;
      }

      triggerHaptic(12);
      toast.success('Talebin alındı, ekibimiz en kısa sürede inceleyecek.');
      onOpenChange(false);
    } catch {
      toast.error('Onay talebi gönderilirken beklenmeyen bir hata oluştu.');
    } finally {
      setSubmitting(false);
    }
  };

  const body = (
    <div className="space-y-4">
      <div className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4">
        <ShieldAlert
          className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400"
          aria-hidden="true"
        />
        <p className="text-sm leading-relaxed text-foreground">
          Güvenli bir topluluk için ilan ve buluşma oluşturmadan önce profilinin onaylanmış olması
          gerekiyor.
        </p>
      </div>

      <p className="text-xs leading-relaxed text-muted-foreground">
        Aşağıdaki butona tıklayarak yönetici ve moderatör ekibimize onay talebi iletebilirsin.
        Profilin onaylandığında (Mavi Tik) 2. el pazar ilanı ve buluşma oluşturma yetkin otomatik
        olarak açılır.
      </p>

      <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="outline"
          disabled={submitting}
          onClick={() => onOpenChange(false)}
          className="min-h-11 sm:min-h-9"
        >
          Kapat
        </Button>
        <Button
          type="button"
          disabled={submitting}
          onClick={() => void handleRequestApproval()}
          className="min-h-11 sm:min-h-9 gap-2"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Gönderiliyor...
            </>
          ) : (
            <>
              <BadgeCheck className="h-4 w-4" aria-hidden="true" />
              Onay Talep Et
            </>
          )}
        </Button>
      </div>
    </div>
  );

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={(next) => !submitting && onOpenChange(next)}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle className="flex items-center gap-2">
              <BadgeCheck className="h-5 w-5 text-sky-500" aria-hidden="true" />
              <span>Profil Onayı Gerekli</span>
            </DrawerTitle>
            <DrawerDescription>
              İlan ve buluşma oluşturmak için onaylı profile sahip olmalısın.
            </DrawerDescription>
          </DrawerHeader>
          {body}
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !submitting && onOpenChange(next)}>
      <DialogContent className="rounded-2xl border-black/5 dark:border-white/10 sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 tracking-tight">
            <BadgeCheck className="h-5 w-5 text-sky-500" aria-hidden="true" />
            <span>Profil Onayı Gerekli</span>
          </DialogTitle>
          <DialogDescription>
            İlan ve buluşma oluşturmak için onaylı profile sahip olmalısın.
          </DialogDescription>
        </DialogHeader>
        {body}
      </DialogContent>
    </Dialog>
  );
}
