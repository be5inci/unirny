'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { signup } from '@/app/actions';

type RegisterFormProps = {
  message?: string;
  error?: string;
};

export function RegisterForm({ message, error }: RegisterFormProps) {
  const [acceptedLegal, setAcceptedLegal] = useState(false);
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [clientError, setClientError] = useState<string | null>(null);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    if (!acceptedLegal) {
      event.preventDefault();
      setClientError(
        "Devam etmek için KVKK Aydınlatma Metni ve Kullanım Koşulları'nı okuduğunuzu ve kabul ettiğinizi onaylamalısınız."
      );
      return;
    }
    setClientError(null);
  };

  return (
    <form action={signup} onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="name">Ad Soyad</Label>
        <Input id="name" name="name" type="text" placeholder="Adınız Soyadınız" required />
      </div>
      <div className="space-y-2">
        <Label htmlFor="email">E-posta</Label>
        <Input id="email" name="email" type="email" placeholder="m@example.com" required />
      </div>
      <div className="space-y-2">
        <Label htmlFor="password">Şifre</Label>
        <Input id="password" name="password" type="password" required />
      </div>

      {/* KVKK gereği onay kutuları varsayılan olarak işaretsiz gelir */}
      <input
        type="hidden"
        name="kvkk_terms_accepted"
        value={acceptedLegal ? 'true' : 'false'}
      />
      <input
        type="hidden"
        name="marketing_consent"
        value={marketingConsent ? 'true' : 'false'}
      />

      <div className="space-y-3 pt-1">
        <div className="flex items-start gap-2.5">
          <Checkbox
            id="kvkk-terms"
            checked={acceptedLegal}
            onCheckedChange={(checked) => {
              const isChecked = Boolean(checked);
              setAcceptedLegal(isChecked);
              if (isChecked) setClientError(null);
            }}
            className="mt-0.5"
            aria-required="true"
          />
          <Label
            htmlFor="kvkk-terms"
            className="block text-xs leading-relaxed font-normal text-muted-foreground cursor-pointer select-none"
          >
            <Link
              href="/legal/kvkk"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-foreground underline underline-offset-4 hover:text-primary"
            >
              KVKK Aydınlatma Metni
            </Link>{' '}
            ve{' '}
            <Link
              href="/legal/terms"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-foreground underline underline-offset-4 hover:text-primary"
            >
              Kullanım Koşulları
            </Link>
            &apos;nı okudum, kabul ediyorum. <span className="text-destructive">*</span>
          </Label>
        </div>

        <div className="flex items-start gap-2.5">
          <Checkbox
            id="marketing-consent"
            checked={marketingConsent}
            onCheckedChange={(checked) => setMarketingConsent(Boolean(checked))}
            className="mt-0.5"
          />
          <Label
            htmlFor="marketing-consent"
            className="block text-xs leading-relaxed font-normal text-muted-foreground cursor-pointer select-none"
          >
            Kampüs etkinlikleri ve duyurular hakkında bilgilendirme e-postaları almayı kabul
            ediyorum. (İsteğe bağlı)
          </Label>
        </div>
      </div>

      {clientError && <p className="text-sm text-destructive">{clientError}</p>}
      {error && <p className="text-sm text-red-500">{error}</p>}
      {message && <p className="text-sm text-green-500">{message}</p>}

      <Button className="w-full" type="submit" disabled={!acceptedLegal}>
        Kayıt Ol
      </Button>
    </form>
  );
}

