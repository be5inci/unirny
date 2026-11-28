import Link from 'next/link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { RegisterForm } from './RegisterForm';

export default async function RegisterPage(props: {
  searchParams: Promise<{ message?: string; error?: string }>;
}) {
  const searchParams = await props.searchParams;
  const { message, error } = searchParams;

  return (
    <div className="container mx-auto flex min-h-[calc(100vh-4rem)] w-full flex-col items-center justify-center px-4 py-12">
      <Card className="w-full max-w-[440px]">
        <CardHeader className="space-y-1">
          <CardTitle className="text-2xl text-center">Hesap Oluştur</CardTitle>
          <CardDescription className="text-center">
            unirny topluluğuna katılmak için bilgilerinizi girin.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <RegisterForm message={message} error={error} />
        </CardContent>
        <CardFooter className="flex flex-col gap-2 text-center text-sm text-muted-foreground">
          <p>
            Zaten hesabınız var mı?{' '}
            <Link href="/login" className="underline underline-offset-4 hover:text-primary">
              Giriş Yap
            </Link>
          </p>
        </CardFooter>
      </Card>
    </div>
  );
}
