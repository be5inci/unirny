import type { Metadata } from 'next';
import Link from 'next/link';
import { Cookie } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Çerez Politikası | unirny',
  description:
    'unirny platformunda kullanılan çerez türleri, kullanım amaçları ve çerez tercihlerinin yönetimi.',
};

export default function CookiesPage() {
  return (
    <div className="space-y-8">
      <header className="space-y-3 border-b pb-6">
        <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
          <Cookie className="size-3.5" />
          Çerez ve Yerel Depolama Bilgilendirmesi
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">Çerez Politikası</h1>
        <p className="text-sm text-muted-foreground">
          Son Güncelleme: 28 Kasım 2026 • Alan Adı: unirny.com
        </p>
      </header>

      <section className="space-y-3 text-sm sm:text-base leading-relaxed text-muted-foreground">
        <p>
          Bu Çerez Politikası, <strong className="text-foreground">unirny.com</strong> ziyaretiniz
          sırasında cihazınızda saklanan çerezler (cookies) ve benzeri tarayıcı depolama
          teknolojilerinin (ör. <code className="rounded bg-muted px-1.5 py-0.5 text-xs">localStorage</code> ve{' '}
          <code className="rounded bg-muted px-1.5 py-0.5 text-xs">sessionStorage</code>) hangi
          amaçlarla kullanıldığını ve tercihlerinizi nasıl yönetebileceğinizi açıklamaktadır.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold tracking-tight">1. Çerez Nedir?</h2>
        <p className="text-sm sm:text-base leading-relaxed text-muted-foreground">
          Çerezler, bir internet sitesini ziyaret ettiğinizde tarayıcınız aracılığıyla bilgisayarınıza
          veya mobil cihazınıza kaydedilen küçük metin dosyalarıdır. Çerezler; oturumunuzun açık
          kalmasını sağlamak, güvenlik önlemlerini uygulamak, tema gibi kişiselleştirme ayarlarınızı
          hatırlamak ve platform deneyiminizi geliştirmek için kullanılır.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold tracking-tight">
          2. unirny&apos;de Kullanılan Çerez ve Depolama Türleri
        </h2>
        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted/60 text-foreground">
              <tr>
                <th className="px-4 py-3 font-semibold">Kategori</th>
                <th className="px-4 py-3 font-semibold">Örnek Kayıt / Amaç</th>
                <th className="px-4 py-3 font-semibold">Durum</th>
              </tr>
            </thead>
            <tbody className="divide-y text-muted-foreground">
              <tr>
                <td className="px-4 py-3 font-medium text-foreground align-top">
                  Zorunlu Çerezler
                </td>
                <td className="px-4 py-3">
                  Kimlik doğrulama ve oturum güvenliği çerezleri (<code className="text-xs">sb-*-auth-token</code>).
                  Giriş yapabilmeniz, korumalı sayfalara erişebilmeniz ve CSRF/oturum güvenliğinin
                  sağlanması için gereklidir.
                </td>
                <td className="px-4 py-3 align-top">
                  <span className="inline-flex rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
                    Her Zaman Aktif
                  </span>
                </td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-foreground align-top">
                  İşlevsellik ve Tercih Kayıtları
                </td>
                <td className="px-4 py-3">
                  Tema seçiminiz (<code className="text-xs">theme</code>), çerez onay tercihiniz (
                  <code className="text-xs">unirny_cookie_consent</code>) ve kapattığınız duyuru
                  bildirimlerinin (<code className="text-xs">dismissedAnnouncements</code>)
                  hatırlanması.
                </td>
                <td className="px-4 py-3 align-top">
                  <span className="inline-flex rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-secondary-foreground">
                    Tercihe Bağlı / İşlevsel
                  </span>
                </td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-foreground align-top">
                  Performans ve Analitik Çerezler
                </td>
                <td className="px-4 py-3">
                  Platformun hangi özelliklerinin daha verimli çalıştığını anlamak ve kullanıcı
                  deneyimini iyileştirmek amacıyla anonim/toplu kullanım istatistikleri oluşturmak.
                </td>
                <td className="px-4 py-3 align-top">
                  <span className="inline-flex rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                    Açık Onay ile
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold tracking-tight">3. Sürelerine Göre Çerezler</h2>
        <ul className="list-disc pl-6 space-y-2 text-sm sm:text-base text-muted-foreground">
          <li>
            <strong className="text-foreground">Oturum Çerezleri:</strong> Tarayıcınızı kapattığınızda
            otomatik olarak silinen geçici çerezlerdir.
          </li>
          <li>
            <strong className="text-foreground">Kalıcı Çerezler ve Yerel Depolama:</strong> Siz
            silene veya geçerlilik süresi dolana kadar cihazınızda kalan ve oturum/tema/çerez onay
            tercihlerinizi hatırlayan kayıtlardır.
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold tracking-tight">
          4. Çerez Tercihlerinizi Nasıl Yönetebilirsiniz?
        </h2>
        <p className="text-sm sm:text-base leading-relaxed text-muted-foreground">
          Platform&apos;u ilk ziyaretinizde ekranın alt kısmında görünen çerez bildirim çubuğu
          üzerinden <strong className="text-foreground">&ldquo;Kabul Et&rdquo;</strong> veya{' '}
          <strong className="text-foreground">&ldquo;Sadece Zorunlular&rdquo;</strong> seçenekleri
          ile tercihinizi belirleyebilirsiniz. Ayrıca kullandığınız internet tarayıcısının ayarlar
          menüsünden çerezleri dilediğiniz zaman görüntüleyebilir, kısıtlayabilir veya silebilirsiniz:
        </p>
        <ul className="list-disc pl-6 space-y-1.5 text-sm sm:text-base text-muted-foreground">
          <li>Google Chrome: Ayarlar &rarr; Gizlilik ve güvenlik &rarr; Çerezler ve diğer site verileri</li>
          <li>Mozilla Firefox: Ayarlar &rarr; Gizlilik ve Güvenlik &rarr; Çerezler ve Site Verileri</li>
          <li>Safari: Ayarlar &rarr; Gizlilik &rarr; Web Sitesi Verilerini Yönet</li>
          <li>Microsoft Edge: Ayarlar &rarr; Çerezler ve site izinleri</li>
        </ul>
        <p className="text-sm text-muted-foreground">
          Zorunlu oturum çerezlerinin tarayıcı üzerinden tamamen engellenmesi durumunda hesabınıza
          giriş yapma ve oturumunuzu koruma gibi temel işlevler düzgün çalışmayabilir.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold tracking-tight">5. İletişim ve İlgili Metinler</h2>
        <p className="text-sm sm:text-base leading-relaxed text-muted-foreground">
          Çerez politikamız hakkında sorularınız için{' '}
          <a
            href="mailto:n3xus.netw0rk2026@gmail.com"
            className="font-medium text-primary underline underline-offset-4"
          >
            n3xus.netw0rk2026@gmail.com
          </a>{' '}
          adresinden bizimle iletişime geçebilir; kişisel veri işleme ilkelerimiz için{' '}
          <Link href="/legal/kvkk" className="text-primary underline underline-offset-4">
            KVKK Aydınlatma Metni
          </Link>{' '}
          ve{' '}
          <Link href="/legal/privacy" className="text-primary underline underline-offset-4">
            Gizlilik Politikası
          </Link>{' '}
          sayfalarını inceleyebilirsiniz.
        </p>
      </section>
    </div>
  );
}

