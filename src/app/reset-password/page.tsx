'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Eye, EyeOff, KeyRound } from 'lucide-react';
import { toast } from 'sonner';
import { createClient } from '@/utils/supabase/client';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

function formatUpdateError(message?: string): string {
  if (!message) return 'Şifre güncellenirken bir hata oluştu.';
  const lower = message.toLowerCase();
  if (lower.includes('different from the old password') || lower.includes('same_password')) {
    return 'Yeni şifreniz mevcut şifrenizle aynı olamaz.';
  }
  if (lower.includes('at least') || lower.includes('weak') || lower.includes('short')) {
    return 'Şifreniz en az 6 karakter uzunluğunda olmalıdır.';
  }
  if (lower.includes('auth session missing') || lower.includes('session')) {
    return 'Şifre sıfırlama oturumunuz geçersiz veya süresi dolmuş. Lütfen yeni bir sıfırlama bağlantısı isteyin.';
  }
  return `Şifre güncellenemedi: ${message}`;
}

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [hasSession, setHasSession] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createClient();
    let active = true;

    const checkSession = async () => {
      const { data } = await supabase.auth.getSession();
      if (!active) return;
      setHasSession(Boolean(data.session));
      setCheckingSession(false);
    };

    checkSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === 'PASSWORD_RECOVERY' || event === 'SIGNED_IN' || session) {
        setHasSession(true);
        setCheckingSession(false);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (password.length < 6) {
      const msg = 'Yeni şifreniz en az 6 karakter olmalıdır.';
      setErrorMessage(msg);
      toast.error(msg);
      return;
    }

    if (password !== confirmPassword) {
      const msg = 'Girdiğiniz şifreler birbiriyle eşleşmiyor.';
      setErrorMessage(msg);
      toast.error(msg);
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({ password });

      if (error) {
        const friendly = formatUpdateError(error.message);
        setErrorMessage(friendly);
        toast.error(friendly);
        return;
      }

      const msg = 'Şifreniz başarıyla güncellendi! Giriş sayfasına yönlendiriliyorsunuz...';
      setSuccessMessage(msg);
      toast.success('Şifreniz başarıyla güncellendi.');

      // Yeni şifreyle temiz giriş yapılması için mevcut kurtarma oturumunu kapat
      await supabase.auth.signOut();

      const loginMessage = encodeURIComponent(
        'Şifreniz başarıyla güncellendi. Yeni şifrenizle giriş yapabilirsiniz.'
      );
      router.replace(`/login?message=${loginMessage}`);
      router.refresh();
    } catch {
      const msg = 'Beklenmeyen bir hata oluştu. Lütfen tekrar deneyin.';
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container mx-auto flex min-h-[calc(100vh-4rem)] w-full flex-col items-center justify-center px-4 py-12">
      <Card className="w-full max-w-[420px]">
        <CardHeader className="space-y-1">
          <div className="mx-auto mb-2 flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary">
            <KeyRound className="h-5 w-5" />
          </div>
          <CardTitle className="text-2xl text-center">Yeni Şifre Belirle</CardTitle>
          <CardDescription className="text-center">
            Hesabınız için güçlü ve hatırlayabileceğiniz yeni bir şifre belirleyin.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {checkingSession ? (
            <div className="flex flex-col items-center justify-center gap-3 py-8 text-sm text-muted-foreground">
              <div className="h-7 w-7 animate-spin rounded-full border-2 border-primary border-t-transparent" />
              <span>Bağlantı doğrulanıyor...</span>
            </div>
          ) : !hasSession ? (
            <div className="space-y-4 text-center">
              <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-3 text-sm text-destructive">
                Şifre sıfırlama bağlantınız geçersiz veya süresi dolmuş. Lütfen e-posta adresinizle yeni bir sıfırlama bağlantısı isteyin.
              </div>
              <Button
                className="w-full min-h-11 sm:min-h-10"
                render={<Link href="/forgot-password" />}
              >
                Yeni Sıfırlama Bağlantısı İste
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="password">Yeni Şifre</Label>
                <div className="relative">
                  <Input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="En az 6 karakter"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={loading}
                    className="pr-10 text-base sm:text-sm"
                    autoComplete="new-password"
                    minLength={6}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted-foreground hover:text-foreground"
                    aria-label={showPassword ? 'Şifreyi gizle' : 'Şifreyi göster'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirmPassword">Yeni Şifre (Tekrar)</Label>
                <Input
                  id="confirmPassword"
                  name="confirmPassword"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Yeni şifrenizi tekrar girin"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  disabled={loading}
                  className="text-base sm:text-sm"
                  autoComplete="new-password"
                  minLength={6}
                  required
                />
              </div>

              {errorMessage && (
                <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm text-destructive">
                  {errorMessage}
                </div>
              )}

              {successMessage && (
                <div className="flex items-start gap-2 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-2.5 text-sm text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{successMessage}</span>
                </div>
              )}

              <Button className="w-full min-h-11 sm:min-h-10" type="submit" disabled={loading}>
                {loading ? 'Güncelleniyor...' : 'Şifreyi Güncelle'}
              </Button>
            </form>
          )}
        </CardContent>
        <CardFooter className="flex flex-col gap-2 text-center text-sm text-muted-foreground">
          <Link
            href="/login"
            className="underline-offset-4 hover:text-primary hover:underline"
          >
            Giriş Sayfasına Dön
          </Link>
        </CardFooter>
      </Card>
    </div>
  );
}
