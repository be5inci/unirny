import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <div className="container mx-auto flex min-h-[60vh] flex-col items-center justify-center px-4 py-16 text-center space-y-5">
      <div className="space-y-2">
        <p className="text-sm font-semibold uppercase tracking-widest text-primary">404</p>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">Sayfa Bulunamadı</h1>
        <p className="text-sm sm:text-base text-muted-foreground max-w-md mx-auto">
          Aradığınız sayfa taşınmış, silinmiş veya adresi değişmiş olabilir.
        </p>
      </div>
      <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
        <Button size="lg" render={<Link href="/" prefetch={true} />} className="w-full sm:w-auto">
          Ana Sayfaya Dön
        </Button>
        <Button
          size="lg"
          variant="outline"
          render={<Link href="/feed" prefetch={true} />}
          className="w-full sm:w-auto"
        >
          Akışa Git
        </Button>
      </div>
    </div>
  );
}
