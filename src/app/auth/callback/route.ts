import { NextResponse } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
import { createClient } from '@/utils/supabase/server';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const tokenHash = searchParams.get('token_hash');
  const type = searchParams.get('type') as EmailOtpType | null;
  const rawNext = searchParams.get('next') ?? '/';

  // Open-redirect koruması: yalnızca uygulama içi göreceli yollara izin ver
  const next = rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : '/';

  const buildRedirectUrl = (path: string) => {
    const forwardedHost = request.headers.get('x-forwarded-host');
    const isLocalEnv = process.env.NODE_ENV === 'development';

    if (isLocalEnv) {
      return `${origin}${path}`;
    }
    if (forwardedHost) {
      return `https://${forwardedHost}${path}`;
    }
    return `${origin}${path}`;
  };

  const supabase = await createClient();

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(buildRedirectUrl(next));
    }
  } else if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({
      type,
      token_hash: tokenHash,
    });
    if (!error) {
      return NextResponse.redirect(buildRedirectUrl(next));
    }
  }

  const errorMessage = encodeURIComponent(
    'Doğrulama bağlantısı geçersiz veya süresi dolmuş. Lütfen tekrar deneyin.'
  );
  return NextResponse.redirect(buildRedirectUrl(`/login?error=${errorMessage}`));
}
