import type { Metadata } from 'next';
import Link from 'next/link';
import { FileText } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Kullanım Koşulları ve Topluluk Kuralları | unirny',
  description:
    'unirny üniversite topluluk ve sosyal etkileşim platformu kullanım koşulları ve topluluk kuralları.',
};

export default function TermsPage() {
  return (
    <div className="space-y-8">
      <header className="space-y-3 border-b pb-6">
        <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
          <FileText className="size-3.5" />
          Üyelik Sözleşmesi ve Topluluk İlkeleri
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">
          Kullanım Koşulları ve Topluluk Kuralları
        </h1>
        <p className="text-sm text-muted-foreground">
          Son Güncelleme: 28 Kasım 2026 • Alan Adı: unirny.com
        </p>
      </header>

      <section className="space-y-3 text-sm sm:text-base leading-relaxed text-muted-foreground">
        <p>
          <strong className="text-foreground">unirny.com</strong> (&ldquo;unirny&rdquo; veya
          &ldquo;Platform&rdquo;) web sitesine ve sunduğu topluluk hizmetlerine erişerek veya hesap
          oluşturarak işbu Kullanım Koşulları ve Topluluk Kuralları&apos;nı okuduğunuzu, anladığınızı
          ve kabul ettiğinizi beyan etmiş olursunuz. Bu koşulları kabul etmiyorsanız Platform&apos;u
          kullanmamanız gerekmektedir.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold tracking-tight">1. Platformun Kapsamı</h2>
        <p className="text-sm sm:text-base leading-relaxed text-muted-foreground">
          unirny; bağımsız ve bireysel bir topluluk projesi olarak geliştirilen, üniversite
          öğrencileri, mezunlar, kulüpler ve mentörler arasında akademik, sosyal ve proje odaklı iş
          birliğini destekleyen bir sosyal etkileşim platformudur. Platform kapsamında; topluluk/grup
          oluşturma, proje ekibi kurma, mentörlük oturumları, etkinlik duyuruları, ders notu/ödev
          paylaşımı, kampüs akışı, şehir ağı, öğrenci pazarı ilanları ve üyeler arası mesajlaşma
          hizmetleri sunulmaktadır.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold tracking-tight">
          2. Üyelik Şartları ve Hesap Güvenliği
        </h2>
        <ul className="list-disc pl-6 space-y-2 text-sm sm:text-base text-muted-foreground">
          <li>
            Platform&apos;a üye olabilmek için en az 18 yaşında olmanız veya yasal veli/vasi iznine
            sahip bir yükseköğretim öğrencisi olmanız gerekmektedir.
          </li>
          <li>
            Kayıt sırasında verdiğiniz ad, e-posta, üniversite ve bölüm gibi bilgilerin doğru ve
            güncel olmasından bizzat sorumlusunuz. Yanıltıcı veya başkasına ait kimlik bilgileriyle
            hesap açılamaz.
          </li>
          <li>
            Hesap şifrenizin gizliliğini korumak ve hesabınız üzerinden gerçekleştirilen tüm
            işlemlerden sorumlu olmak sizin yükümlülüğünüzdür. Yetkisiz bir erişim fark ettiğinizde
            derhal{' '}
            <a
              href="mailto:n3xus.netw0rk2026@gmail.com"
              className="font-medium text-primary underline underline-offset-4"
            >
              n3xus.netw0rk2026@gmail.com
            </a>{' '}
            adresi üzerinden Platform yönetimiyle iletişime geçmelisiniz.
          </li>
          <li>
            Her kullanıcı yalnızca kendisine ait bir hesap kullanabilir; hesaplar üçüncü kişilere
            devredilemez veya satılamaz.
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold tracking-tight">
          3. Topluluk Kuralları ve Yasaklı Davranışlar
        </h2>
        <p className="text-sm sm:text-base leading-relaxed text-muted-foreground">
          unirny&apos;nin güvenli, saygılı ve üretken bir üniversite ekosistemi olarak kalması için
          tüm üyelerin aşağıdaki kurallara uyması zorunludur:
        </p>
        <ul className="list-disc pl-6 space-y-2 text-sm sm:text-base text-muted-foreground">
          <li>
            <strong className="text-foreground">Saygı ve Güvenlik:</strong> Hakaret, tehdit,
            taciz, siber zorbalık, ayrımcılık, nefret söylemi ve şiddet çağrısı içeren hiçbir
            paylaşım veya mesaja izin verilmez.
          </li>
          <li>
            <strong className="text-foreground">Akademik Dürüstlük ve Telif Hakları:</strong>{' '}
            Başkalarının telif haklarını ihlal eden ders kitapları, izinsiz sınav soruları, ücretli
            sınav/ödev yaptırma teklifleri veya korsan yazılım paylaşımları yasaktır.
          </li>
          <li>
            <strong className="text-foreground">Kişisel Verilerin Gizliliği:</strong> Başka bir
            kullanıcının veya üçüncü kişinin telefon numarası, adresi, özel yazışması veya kişisel
            verileri açık rızası olmaksızın ifşa edilemez.
          </li>
          <li>
            <strong className="text-foreground">Spam ve Manipülasyon:</strong> İzinsiz reklam,
            zincir mesaj, sahte etkileşim, karma puanı manipülasyonu, bot/otomatik veri kazıma
            (scraping) ve güvenlik açıklarını istismar etmeye yönelik girişimler yasaktır.
          </li>
          <li>
            <strong className="text-foreground">Kampüs Pazarı ve İlan Kuralları:</strong> Türkiye
            Cumhuriyeti mevzuatınca satışı veya devri yasaklanan ürünler, yanıltıcı/sahte ilanlar ve
            dolandırıcılık amaçlı paylaşımlar kesinlikle yasaktır.
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold tracking-tight">
          4. Kullanıcı İçerikleri ve Fikri Mülkiyet
        </h2>
        <p className="text-sm sm:text-base leading-relaxed text-muted-foreground">
          Platform&apos;da paylaştığınız gönderi, proje açıklaması, ders notu, yorum ve ilanların
          tüm hukuki ve cezai sorumluluğu içeriği oluşturan kullanıcıya aittir. Paylaştığınız
          içerikler üzerindeki mülkiyet haklarınız size ait olmaya devam eder; ancak bu içerikleri
          Platform üzerinde yayınlayarak unirny&apos;ye, hizmetlerin sunulması ve tanıtılması
          amacıyla bu içerikleri Platform içinde görüntüleme, çoğaltma ve teknik olarak işleme
          konusunda münhasır olmayan, ücretsiz bir kullanım izni vermiş olursunuz.
        </p>
        <p className="text-sm sm:text-base leading-relaxed text-muted-foreground">
          unirny projesine ait ad, logo, arayüz tasarımı, yazılım kodları ve özgün içerikler
          üzerindeki tüm fikri mülkiyet hakları proje geliştiricisine aittir; izinsiz kopyalanamaz
          veya ticari amaçla kullanılamaz.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold tracking-tight">
          5. Yer Sağlayıcı Konumu ve Üçüncü Kişilerle İlişkiler
        </h2>
        <p className="text-sm sm:text-base leading-relaxed text-muted-foreground">
          unirny, 5651 sayılı Kanun kapsamında yer sağlayıcı sıfatıyla hizmet vermektedir. Kampüs
          Pazarı ilanları, mentörlük görüşmeleri, yüz yüze kampüs etkinlikleri veya proje ortaklıkları
          kapsamında kullanıcıların birbirleriyle kurdukları maddi veya manevi ilişkilerde unirny
          taraf değildir. Kullanıcılar, fiziksel buluşmalarda ve ikinci el ürün alışverişlerinde
          gerekli kişisel güvenlik ve doğrulama önlemlerini almakla yükümlüdür.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold tracking-tight">
          6. Moderasyon, İçerik Kaldırma ve Hesap Feshi
        </h2>
        <p className="text-sm sm:text-base leading-relaxed text-muted-foreground">
          unirny moderasyon ekibi, işbu koşullara veya yürürlükteki mevzuata aykırı olduğu tespit
          edilen içerikleri önceden bildirimde bulunmaksızın kaldırma, kullanıcıya uyarı verme,
          hesabı geçici olarak askıya alma veya kalıcı olarak kapatma hakkını saklı tutar.
          Kullanıcılar diledikleri zaman hesaplarını sonlandırarak üyelikten ayrılabilirler.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold tracking-tight">
          7. Hizmet Sürekliliği ve Sorumluluk Sınırı
        </h2>
        <p className="text-sm sm:text-base leading-relaxed text-muted-foreground">
          Platform &ldquo;olduğu gibi&rdquo; sunulmaktadır. Teknik bakım, güncelleme veya mücbir
          sebepler nedeniyle hizmette geçici kesintiler yaşanabilir. unirny, kullanıcı kaynaklı
          hatalardan, üçüncü taraf bağlantılardan veya öngörülemeyen teknik aksaklıklardan doğabilecek
          dolaylı zararlardan sorumlu tutulamaz.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold tracking-tight">
          8. Koşullarda Değişiklik ve Uygulanacak Hukuk
        </h2>
        <p className="text-sm sm:text-base leading-relaxed text-muted-foreground">
          unirny, bu koşulları güncel ihtiyaçlar ve yasal düzenlemeler doğrultusunda değiştirme
          hakkını saklı tutar. Güncel metin unirny.com üzerinde yayımlandığı tarihte yürürlüğe
          girer. İşbu koşulların yorumlanmasında ve uygulanmasında Türkiye Cumhuriyeti hukuku
          geçerlidir. Koşullar veya içerik bildirimleri için{' '}
          <a
            href="mailto:n3xus.netw0rk2026@gmail.com"
            className="font-medium text-primary underline underline-offset-4"
          >
            n3xus.netw0rk2026@gmail.com
          </a>{' '}
          adresinden bize ulaşabilirsiniz.
        </p>
        <p className="text-sm text-muted-foreground">
          Kişisel verilerinizin işlenmesine ilişkin detaylar için{' '}
          <Link href="/legal/kvkk" className="text-primary underline underline-offset-4">
            KVKK Aydınlatma Metni
          </Link>{' '}
          ve{' '}
          <Link href="/legal/privacy" className="text-primary underline underline-offset-4">
            Gizlilik Politikası
          </Link>{' '}
          sayfalarımızı inceleyebilirsiniz.
        </p>
      </section>
    </div>
  );
}

