import type { Metadata } from 'next';
import Link from 'next/link';
import { Lock } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Gizlilik Politikası | unirny',
  description:
    'unirny platformunda kullanıcı gizliliği, veri güvenliği önlemleri ve bilgi paylaşım ilkeleri.',
};

export default function PrivacyPage() {
  return (
    <div className="space-y-8">
      <header className="space-y-3 border-b pb-6">
        <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
          <Lock className="size-3.5" />
          Gizlilik ve Veri Güvenliği
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">Gizlilik Politikası</h1>
        <p className="text-sm text-muted-foreground">
          Son Güncelleme: 28 Kasım 2026 • Alan Adı: unirny.com
        </p>
      </header>

      <section className="space-y-3 text-sm sm:text-base leading-relaxed text-muted-foreground">
        <p>
          Bu Gizlilik Politikası, bağımsız ve bireysel bir proje olarak geliştirilen{' '}
          <strong className="text-foreground">unirny (unirny.com)</strong> platformunu ziyaret
          ettiğinizde, üye olduğunuzda veya topluluk özelliklerinden faydalandığınızda bilgilerinizin
          nasıl toplandığını, kullanıldığını, korunduğunu ve kontrol edebileceğiniz gizlilik
          tercihlerini açıklar. Kişisel verilerinize ilişkin 6698 sayılı Kanun kapsamındaki detaylı
          yasal bilgilendirmeye{' '}
          <Link href="/legal/kvkk" className="text-primary underline underline-offset-4">
            KVKK Aydınlatma Metni
          </Link>{' '}
          sayfamızdan ulaşabilirsiniz.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold tracking-tight">1. Hangi Bilgileri Topluyoruz?</h2>
        <div className="space-y-2 text-sm sm:text-base leading-relaxed text-muted-foreground">
          <p>
            <strong className="text-foreground">a) Doğrudan Paylaştığınız Bilgiler:</strong> Hesap
            oluştururken girdiğiniz ad-soyad, e-posta adresi, parola (yalnızca şifrelenmiş/hash
            biçiminde) ile profilinizi zenginleştirirken eklediğiniz üniversite, fakülte, bölüm,
            sınıf, şehir, ilgi alanları ve sosyal bağlantılar.
          </p>
          <p>
            <strong className="text-foreground">b) Topluluk Etkileşim Bilgileri:</strong>{' '}
            Oluşturduğunuz proje ilanları, topluluk üyelikleri, etkinlik kayıtları, paylaştığınız
            ders notları/ödevler, kampüs akışı gönderileri, yorumlar, kampüs pazarı ilanları ve
            diğer üyelerle yaptığınız mesajlaşmalar.
          </p>
          <p>
            <strong className="text-foreground">c) Otomatik Toplanan Teknik Veriler:</strong>{' '}
            Oturum güvenliğini sağlamak, hata ayıklamak ve hizmeti kesintisiz sunmak için gerekli
            oturum belirteçleri, tarayıcı türü, tema tercihi ve temel erişim kayıtları.
          </p>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold tracking-tight">
          2. Bilgilerinizi Nasıl Kullanıyoruz?
        </h2>
        <ul className="list-disc pl-6 space-y-2 text-sm sm:text-base text-muted-foreground">
          <li>Hesabınızı doğrulamak, oturumunuzu güvenli biçimde sürdürmek ve profilinizi göstermek,</li>
          <li>
            Aynı üniversite, şehir veya ilgi alanındaki öğrenciler, proje ekipleri ve mentörlerle
            buluşmanızı kolaylaştırmak,
          </li>
          <li>
            Platform içi bildirimleri (proje başvurusu, grup onayı, direkt mesaj, etkinlik duyurusu)
            iletmek,
          </li>
          <li>
            Spam, sahte hesap, yetkisiz erişim ve topluluk kuralları ihlallerini tespit edip önlemek,
          </li>
          <li>
            Açık onay vermeniz halinde kampüs etkinlikleri ve topluluk gelişmeleri hakkında e-posta
            göndermek (bu onayı dilediğiniz zaman geri alabilirsiniz).
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold tracking-tight">
          3. Profil Görünürlüğü ve Topluluk İçi Paylaşım
        </h2>
        <p className="text-sm sm:text-base leading-relaxed text-muted-foreground">
          unirny bir topluluk ve eşleşme platformudur. Profilinizde paylaştığınız adınız,
          üniversiteniz, bölümünüz, şehriniz, ilgi alanlarınız, karma puanınız ve herkese açık
          alanlarda yayınladığınız içerikler (akış gönderileri, proje ilanları, topluluk paylaşımları,
          kampüs pazarı ilanları) diğer kullanıcılar tarafından görüntülenebilir. E-posta adresiniz
          ve şifreniz herkese açık olarak paylaşılmaz; ancak kampüs pazarı veya profilinizde kendi
          rızanızla iletişim bilgisi paylaşmanız halinde bu bilgi diğer üyelerce görülebilir.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold tracking-tight">4. Bilgi Güvenliği Önlemleri</h2>
        <p className="text-sm sm:text-base leading-relaxed text-muted-foreground">
          Kullanıcı verilerinin yetkisiz erişim, kayıp veya değişikliğe karşı korunması için güncel
          teknik ve idari tedbirler uygulanmaktadır:
        </p>
        <ul className="list-disc pl-6 space-y-2 text-sm sm:text-base text-muted-foreground">
          <li>Tüm veri iletişimi HTTPS/TLS şifrelemesi üzerinden gerçekleştirilir.</li>
          <li>
            Parolalar düz metin olarak saklanmaz; modern kriptografik özetleme algoritmaları ile
            korunur.
          </li>
          <li>
            Veritabanı düzeyinde satır bazlı erişim kontrolü (Row Level Security - RLS) ve rol
            tabanlı yetkilendirme uygulanır.
          </li>
          <li>
            Oturum çerezleri güvenlik parametreleriyle yönetilir ve yetkisiz erişim denemeleri
            izlenir.
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold tracking-tight">
          5. Üçüncü Taraf Hizmetler ve Veri Satmama Taahhüdü
        </h2>
        <p className="text-sm sm:text-base leading-relaxed text-muted-foreground">
          unirny, kullanıcılarının kişisel verilerini hiçbir koşulda üçüncü taraflara satmaz veya
          reklam brokerları ile paylaşmaz. Veriler yalnızca Platform&apos;un çalışması için zorunlu
          olan güvenilir teknik altyapı sağlayıcıları (kimlik doğrulama, veritabanı ve barındırma
          hizmetleri) ile gizlilik yükümlülükleri çerçevesinde paylaşılır.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold tracking-tight">
          6. Verileriniz Üzerindeki Kontrolünüz
        </h2>
        <p className="text-sm sm:text-base leading-relaxed text-muted-foreground">
          Profil sayfanız üzerinden bilgilerinizi dilediğiniz zaman güncelleyebilir, paylaştığınız
          içerikleri silebilir, çerez tercihlerinizi yönetebilir ve iletişim onayınızı geri
          çekebilirsiniz. Hesabınızın ve verilerinizin tamamen silinmesini talep etmek için{' '}
          <a
            href="mailto:n3xus.netw0rk2026@gmail.com"
            className="font-medium text-primary underline underline-offset-4"
          >
            n3xus.netw0rk2026@gmail.com
          </a>{' '}
          adresine ulaşabilirsiniz.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold tracking-tight">7. Politika Güncellemeleri</h2>
        <p className="text-sm sm:text-base leading-relaxed text-muted-foreground">
          Platforma yeni özellikler eklendikçe veya yasal gereklilikler değiştikçe bu Gizlilik
          Politikası güncellenebilir. Önemli değişiklikler Platform üzerinden veya e-posta yoluyla
          duyurulur. Çerez kullanımı hakkında ayrıntılı bilgi için{' '}
          <Link href="/legal/cookies" className="text-primary underline underline-offset-4">
            Çerez Politikamızı
          </Link>{' '}
          inceleyebilirsiniz.
        </p>
      </section>
    </div>
  );
}

