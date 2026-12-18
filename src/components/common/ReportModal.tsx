'use client';

import { useEffect, useId, useMemo, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Flag, Loader2, ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';

import { createClient } from '@/utils/supabase/client';
import { useIsMobile } from '@/hooks/use-is-mobile';
import { triggerHaptic } from '@/lib/confetti';
import {
  REPORT_REASONS,
  REPORT_TARGET_LABELS,
  type ReportTargetType,
} from '@/lib/reports';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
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

export interface ReportModalTarget {
  targetType: ReportTargetType;
  targetId: string;
  targetLabel?: string;
}

interface ReportModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  targetType: ReportTargetType;
  targetId: string;
  targetLabel?: string;
}

const MAX_DETAILS_LENGTH = 1000;

export function ReportModal({
  open,
  onOpenChange,
  targetType,
  targetId,
  targetLabel,
}: ReportModalProps) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const isMobile = useIsMobile(768);
  const radioGroupName = useId();
  const detailsInputId = useId();

  const [selectedReason, setSelectedReason] = useState<string>(REPORT_REASONS[0].value);
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Yeni hedef açıldığında formu temizle
  useEffect(() => {
    if (open) {
      setSelectedReason(REPORT_REASONS[0].value);
      setDetails('');
    }
  }, [open, targetType, targetId]);

  const handleClose = () => {
    if (submitting) return;
    onOpenChange(false);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedReason) {
      toast.error('Lütfen bir şikayet sebebi seçin.');
      return;
    }

    if (!targetId) {
      toast.error('Şikayet edilecek içerik bilgisi eksik.');
      return;
    }

    setSubmitting(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        onOpenChange(false);
        toast.info('Şikayet bildirmek için giriş yapmalısınız.');
        router.push('/login');
        return;
      }

      const trimmedDetails = details.trim();
      const { error } = await supabase.from('reports').insert({
        reporter_id: user.id,
        target_type: targetType,
        target_id: targetId,
        reason: selectedReason,
        details: trimmedDetails || null,
      });

      if (error) {
        if (error.code === '23505') {
          toast.info('Bu içerik için zaten bir şikayet bildiriminiz bulunuyor.');
          onOpenChange(false);
          return;
        }
        toast.error('Şikayet gönderilemedi: ' + error.message);
        return;
      }

      triggerHaptic(12);
      toast.success('Şikayetiniz alındı. Moderatör ekibimiz en kısa sürede inceleyecektir.');
      setDetails('');
      setSelectedReason(REPORT_REASONS[0].value);
      onOpenChange(false);
    } catch {
      toast.error('Şikayet gönderilirken beklenmeyen bir hata oluştu.');
    } finally {
      setSubmitting(false);
    }
  };

  const targetTypeLabel = REPORT_TARGET_LABELS[targetType] || 'İçerik';

  const formBody = (
    <form onSubmit={handleSubmit} className="space-y-4">
      {targetLabel && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-black/5 dark:border-white/8 bg-muted/40 px-3.5 py-2.5">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Bildirilen {targetTypeLabel}
            </p>
            <p className="line-clamp-2 text-xs font-medium text-foreground break-words">
              {targetLabel}
            </p>
          </div>
        </div>
      )}

      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold tracking-tight text-foreground">
          Şikayet Sebebi
        </legend>
        <div className="space-y-2 pt-1">
          {REPORT_REASONS.map((option) => {
            const optionId = `${radioGroupName}-${option.value}`;
            const isSelected = selectedReason === option.value;
            return (
              <label
                key={option.value}
                htmlFor={optionId}
                className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-3 transition-all duration-150 active:scale-[0.99] focus-within:ring-2 focus-within:ring-ring ${
                  isSelected
                    ? 'border-primary/50 bg-primary/[0.06] dark:bg-primary/[0.12] shadow-xs'
                    : 'border-black/6 dark:border-white/10 bg-card hover:bg-muted/40'
                }`}
              >
                <input
                  id={optionId}
                  type="radio"
                  name={radioGroupName}
                  value={option.value}
                  checked={isSelected}
                  onChange={() => {
                    triggerHaptic(5);
                    setSelectedReason(option.value);
                  }}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-primary cursor-pointer"
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium leading-tight text-foreground">
                    {option.label}
                  </span>
                  <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">
                    {option.description}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor={detailsInputId} className="text-sm font-medium text-foreground">
            Ek Açıklama <span className="text-xs font-normal text-muted-foreground">(İsteğe bağlı)</span>
          </label>
          <span className="text-[11px] tabular-nums text-muted-foreground">
            {details.length}/{MAX_DETAILS_LENGTH}
          </span>
        </div>
        <Textarea
          id={detailsInputId}
          name="details"
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          maxLength={MAX_DETAILS_LENGTH}
          rows={3}
          placeholder={
            selectedReason === 'Diğer'
              ? 'Lütfen ihlali kısaca açıklayın...'
              : 'İncelemeyi kolaylaştıracak ek detaylar paylaşabilirsiniz...'
          }
          className="rounded-2xl text-base sm:text-sm"
        />
      </div>

      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="outline"
          onClick={handleClose}
          disabled={submitting}
          className="min-h-11 sm:min-h-9"
        >
          Vazgeç
        </Button>
        <Button
          type="submit"
          variant="destructive"
          disabled={submitting || !selectedReason}
          className="min-h-11 sm:min-h-9 gap-1.5 bg-destructive text-white hover:bg-destructive/90"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Gönderiliyor...
            </>
          ) : (
            <>
              <Flag className="h-4 w-4" aria-hidden="true" />
              Şikayeti Gönder
            </>
          )}
        </Button>
      </div>
    </form>
  );

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={(next) => !submitting && onOpenChange(next)}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle className="flex items-center gap-2">
              <Flag className="h-4 w-4 text-destructive" aria-hidden="true" />
              <span>Şikayet Et</span>
            </DrawerTitle>
            <DrawerDescription>
              Bu {targetTypeLabel.toLocaleLowerCase('tr-TR')} içeriğini topluluk kurallarına aykırılık nedeniyle bildirin.
            </DrawerDescription>
          </DrawerHeader>
          {formBody}
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !submitting && onOpenChange(next)}>
      <DialogContent className="rounded-2xl border-black/5 dark:border-white/10 sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 tracking-tight">
            <Flag className="h-4 w-4 text-destructive" aria-hidden="true" />
            <span>Şikayet Et</span>
          </DialogTitle>
          <DialogDescription>
            Bu {targetTypeLabel.toLocaleLowerCase('tr-TR')} içeriğini topluluk kurallarına aykırılık nedeniyle bildirin.
          </DialogDescription>
        </DialogHeader>
        {formBody}
      </DialogContent>
    </Dialog>
  );
}
