import type { Metadata } from 'next';
import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';

export const metadata: Metadata = {
  title: 'KVKK Aydınlatma Metni | unirny',
  description:
    '6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK) kapsamında unirny platformu aydınlatma metni.',
};

export default function KvkkPage() {
  return (
    <div className="space-y-8">
      <header className="space-y-3 border-b pb-6">
        <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
          <ShieldCheck className="size-3.5" />
          6698 Sayılı Kanun Kapsamında Aydınlatma
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">
          Kişisel Verilerin Korunması (KVKK) Aydınlatma Metni
        </h1>
        <p className="text-sm text-muted-foreground">
          Son Güncelleme: 28 Kasım 2026 • Alan Adı: unirny.com
        </p>
      </header>

      <section className="space-y-3 text-sm sm:text-base leading-relaxed text-muted-foreground">
        <p>
          <strong className="text-foreground">unirny</strong> (&ldquo;Platform&rdquo; veya
          &ldquo;Veri Sorumlusu&rdquo;) olarak, üniversite öğrencilerini, toplulukları, proje
          ekiplerini ve mentörleri bir araya getiren <strong className="text-foreground">unirny.com</strong>{' '}
          üzerinden sunulan hizmetler kapsamında kişisel verilerinizin güvenliğine ve gizliliğine
          büyük önem veriyoruz. İşbu Aydınlatma Metni, 6698 sayılı Kişisel Verilerin Korunması
          Kanunu (&ldquo;KVKK&rdquo;) m. 10 uyarınca kişisel verilerinizin hangi amaçlarla
          işlendiği, kimlere aktarılabileceği, toplanma yöntemleri, hukuki sebepleri ve sahip
          olduğunuz haklar hakkında sizleri bilgilendirmek amacıyla hazırlanmıştır.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold tracking-tight">1. Veri Sorumlusu</h2>
        <p className="text-sm sm:text-base leading-relaxed text-muted-foreground">
          KVKK uyarınca kişisel verileriniz, bağımsız ve bireysel bir üniversite topluluk projesi
          olarak geliştirilen <strong className="text-foreground">unirny (unirny.com)</strong>{' '}
          platformu yönetimi tarafından aşağıda açıklanan kapsamda hukuka ve dürüstlük kurallarına
          uygun olarak işlenmektedir.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold tracking-tight">
          2. İşlenen Kişisel Veri Kategorileri
        </h2>
        <p className="text-sm sm:text-base leading-relaxed text-muted-foreground">
          Platform üyeliğiniz ve kullanımınız sırasında aşağıdaki kişisel veri kategorileri
          işlenebilmektedir:
        </p>
        <ul className="list-disc pl-6 space-y-2 text-sm sm:text-base text-muted-foreground">
          <li>
            <strong className="text-foreground">Kimlik Bilgileri:</strong> Ad, soyad ve profil
            fotoğrafı (kullanıcı tarafından eklenmesi halinde).
          </li>
          <li>
            <strong className="text-foreground">İletişim Bilgileri:</strong> E-posta adresi, şehir
            bilgisi ve profilinizde kendi tercihinizle paylaştığınız sosyal medya/iletişim
            bağlantıları.
          </li>
          <li>
            <strong className="text-foreground">Eğitim ve Akademik Bilgiler:</strong> Üniversite,
            fakülte, bölüm, sınıf düzeyi, ilgi alanları, yetenekler ve platform kullanım amacı
            (proje, mentörlük, buluşma vb.).
          </li>
          <li>
            <strong className="text-foreground">Kullanıcı İçerikleri ve Etkileşim Verileri:</strong>{' '}
            Kampüs akışı gönderileri, yorumlar, beğeniler, proje ilanları ve başvuruları, topluluk
            üyelikleri, etkinlik kayıtları, ders notu/ödev paylaşımları, kampüs pazarı ilanları,
            mentörlük eşleşmeleri, karma puanı ve direkt mesaj içerikleri.
          </li>
          <li>
            <strong className="text-foreground">İşlem Güvenliği ve Hukuki Uyum Verileri:</strong>{' '}
            Oturum kayıtları, IP adresi, tarayıcı/cihaz bilgileri, parola özetleri (şifrelenmiş
            olarak), KVKK ve Kullanım Koşulları onay zaman damgaları ile çerez tercih kayıtları.
          </li>
          <li>
            <strong className="text-foreground">Pazarlama ve İletişim Tercihleri:</strong> Açık
            rızanızın bulunması halinde kampüs etkinlikleri ve duyurulara ilişkin ticari/bilgilendirme
            iletişimi onay bilgisi.
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold tracking-tight">
          3. Kişisel Verilerin İşlenme Amaçları
        </h2>
        <ul className="list-disc pl-6 space-y-2 text-sm sm:text-base text-muted-foreground">
          <li>Üyelik kaydının oluşturulması, kimlik doğrulama ve hesap güvenliğinin sağlanması,</li>
          <li>
            Öğrencilerin üniversite, şehir, bölüm ve ilgi alanlarına göre proje ekipleri, topluluklar
            ve mentörlerle eşleştirilmesi,
          </li>
          <li>
            Kampüs etkinlikleri, akış paylaşımları, ders notu/ödev havuzu, kampüs pazarı ve mesajlaşma
            özelliklerinin sunulması,
          </li>
          <li>
            Topluluk kurallarının uygulanması, içerik moderasyonu, spam ve kötüye kullanımın
            önlenmesi,
          </li>
          <li>
            Kullanıcı destek taleplerinin yanıtlanması ve platform performansının iyileştirilmesi,
          </li>
          <li>
            5651 sayılı Kanun ve ilgili mevzuattan doğan yasal yükümlülüklerin yerine getirilmesi ve
            hukuki uyuşmazlıklarda delil teşkil etmesi,
          </li>
          <li>
            Açık rızanızın bulunması halinde kampüs etkinlikleri, yeni özellikler ve topluluk
            duyuruları hakkında e-posta bilgilendirmesi yapılması.
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold tracking-tight">
          4. Kişisel Verilerin Toplanma Yöntemi ve Hukuki Sebepleri
        </h2>
        <p className="text-sm sm:text-base leading-relaxed text-muted-foreground">
          Kişisel verileriniz; unirny.com web uygulaması üzerindeki kayıt ve profil formları,
          platform içi etkileşimler, çerezler ve elektronik iletişim kanalları aracılığıyla otomatik
          veya kısmen otomatik yollarla toplanmaktadır. Bu veriler KVKK m. 5 kapsamında aşağıdaki
          hukuki sebeplere dayanılarak işlenir:
        </p>
        <ul className="list-disc pl-6 space-y-2 text-sm sm:text-base text-muted-foreground">
          <li>
            <strong className="text-foreground">Sözleşmenin kurulması veya ifası (m. 5/2-c):</strong>{' '}
            Üyelik sözleşmesinin kurulması ve temel platform özelliklerinin sunulması.
          </li>
          <li>
            <strong className="text-foreground">Hukuki yükümlülüğün yerine getirilmesi (m. 5/2-ç):</strong>{' '}
            Yetkili kurum taleplerinin karşılanması ve log/onay kayıtlarının tutulması.
          </li>
          <li>
            <strong className="text-foreground">Bir hakkın tesisi, kullanılması veya korunması (m. 5/2-e):</strong>{' '}
            Olası ihtilaflarda onay ve işlem kayıtlarının saklanması.
          </li>
          <li>
            <strong className="text-foreground">Meşru menfaat (m. 5/2-f):</strong> Platform
            güvenliğinin sağlanması, dolandırıcılık ve kötüye kullanımın engellenmesi, hizmet
            kalitesinin artırılması.
          </li>
          <li>
            <strong className="text-foreground">Açık rıza (m. 5/1):</strong> Kampüs etkinlikleri ve
            duyurular için bilgilendirme e-postası gönderimi ile zorunlu olmayan analitik çerezlerin
            kullanımı.
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold tracking-tight">
          5. Kişisel Verilerin Aktarılması
        </h2>
        <p className="text-sm sm:text-base leading-relaxed text-muted-foreground">
          Kişisel verileriniz; KVKK m. 8 ve m. 9 hükümlerine uygun olarak ve yalnızca gerekli olduğu
          ölçüde aşağıdaki taraflarla paylaşılabilir:
        </p>
        <ul className="list-disc pl-6 space-y-2 text-sm sm:text-base text-muted-foreground">
          <li>
            <strong className="text-foreground">Platform Üyeleri:</strong> Profilinizde yer alan ad,
            üniversite, bölüm, ilgi alanları ve herkese açık topluluk/proje/akış paylaşımlarınız
            platformun doğası gereği diğer kayıtlı üyeler tarafından görüntülenebilir.
          </li>
          <li>
            <strong className="text-foreground">Teknik Altyapı ve Hizmet Sağlayıcılar:</strong>{' '}
            Kimlik doğrulama, veritabanı, bulut barındırma ve e-posta iletim hizmetlerini sunan
            teknik hizmet sağlayıcılar (ör. Supabase ve bulut barındırma altyapıları) ile veri
            güvenliği tedbirleri alınarak paylaşım yapılabilir.
          </li>
          <li>
            <strong className="text-foreground">Yetkili Kamu Kurum ve Kuruluşları:</strong> Yasal
            yükümlülükler kapsamında mahkemeler, savcılıklar ve yetkili düzenleyici kurumlar.
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold tracking-tight">
          6. Saklama Süresi ve İmha
        </h2>
        <p className="text-sm sm:text-base leading-relaxed text-muted-foreground">
          Kişisel verileriniz, işlenme amacının gerektirdiği süre boyunca ve ilgili mevzuatta
          öngörülen zamanaşımı süreleri (örneğin 5651 sayılı Kanun ve Türk Borçlar Kanunu kapsamındaki
          saklama yükümlülükleri) dikkate alınarak muhafaza edilir. Hesabınızı silmeniz veya işlenme
          şartlarının ortadan kalkması halinde verileriniz silinir, yok edilir veya anonim hale
          getirilir.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold tracking-tight">
          7. KVKK m. 11 Kapsamındaki Haklarınız
        </h2>
        <p className="text-sm sm:text-base leading-relaxed text-muted-foreground">
          KVKK&apos;nın 11. maddesi uyarınca veri sorumlusuna başvurarak aşağıdaki haklara sahipsiniz:
        </p>
        <ul className="list-disc pl-6 space-y-1.5 text-sm sm:text-base text-muted-foreground">
          <li>Kişisel verilerinizin işlenip işlenmediğini öğrenme,</li>
          <li>Kişisel verileriniz işlenmişse buna ilişkin bilgi talep etme,</li>
          <li>
            Kişisel verilerinizin işlenme amacını ve bunların amacına uygun kullanılıp kullanılmadığını
            öğrenme,
          </li>
          <li>
            Yurt içinde veya yurt dışında kişisel verilerinizin aktarıldığı üçüncü kişileri bilme,
          </li>
          <li>
            Kişisel verilerinizin eksik veya yanlış işlenmiş olması halinde bunların düzeltilmesini
            isteme,
          </li>
          <li>
            KVKK m. 7 şartları çerçevesinde kişisel verilerinizin silinmesini veya yok edilmesini
            isteme,
          </li>
          <li>
            Düzeltme, silme ve yok etme işlemlerinin kişisel verilerin aktarıldığı üçüncü kişilere
            bildirilmesini isteme,
          </li>
          <li>
            İşlenen verilerin münhasıran otomatik sistemler vasıtasıyla analiz edilmesi suretiyle
            aleyhinize bir sonucun ortaya çıkmasına itiraz etme,
          </li>
          <li>
            Kişisel verilerinizin kanuna aykırı olarak işlenmesi sebebiyle zarara uğramanız halinde
            zararın giderilmesini talep etme.
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold tracking-tight">8. Başvuru ve İletişim</h2>
        <p className="text-sm sm:text-base leading-relaxed text-muted-foreground">
          KVKK kapsamındaki taleplerinizi, Veri Sorumlusuna Başvuru Usul ve Esasları Hakkında
          Tebliğ&apos;e uygun olarak kayıtlı e-posta adresiniz üzerinden{' '}
          <a
            href="mailto:n3xus.netw0rk2026@gmail.com"
            className="font-medium text-primary underline underline-offset-4"
          >
            n3xus.netw0rk2026@gmail.com
          </a>{' '}
          adresine iletebilirsiniz. Başvurularınız niteliğine göre en kısa sürede ve en geç 30
          (otuz) gün içinde ücretsiz olarak sonuçlandırılacaktır.
        </p>
        <p className="text-sm text-muted-foreground">
          Ayrıca{' '}
          <Link href="/legal/privacy" className="text-primary underline underline-offset-4">
            Gizlilik Politikamızı
          </Link>{' '}
          ve{' '}
          <Link href="/legal/cookies" className="text-primary underline underline-offset-4">
            Çerez Politikamızı
          </Link>{' '}
          inceleyebilirsiniz.
        </p>
      </section>

      <footer className="rounded-xl bg-muted/50 p-4 text-xs text-muted-foreground">
        Bu metin, unirny.com platformunun faaliyet kapsamına uygun olarak hazırlanmış bilgilendirme
        metnidir. Mevzuat veya platform özelliklerindeki değişikliklere göre güncellenebilir.
      </footer>
    </div>
  );
}

