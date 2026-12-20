import type { Metadata } from "next";
import Link from "next/link";
import { brand } from "@bulten/email-templates";

export const metadata: Metadata = {
  title: "KVKK aydınlatma metni",
  description: `${brand.name} üyelik ve e-posta hizmetlerinde kişisel verilerin işlenmesine ilişkin aydınlatma metni.`,
};

/**
 * 6698 sayılı KVKK m. 10 ve Aydınlatma Yükümlülüğünün Yerine Getirilmesinde Uyulacak
 * Usul ve Esaslar Hakkında Tebliğ'e göre hazırlandı. Veri sorumlusu bilgileri site
 * sahibinden alındı (2026-12-18); telefon bilinçli olarak yazılmıyor. Metnin bir
 * hukukçuya kontrol ettirilmesi önerilir. Veri işleme değişirse (yeni form, yeni
 * hizmet sağlayıcı, yeni çerez) bu sayfa ve LAST_UPDATED birlikte güncellenmeli.
 */
const CONTROLLER = {
  name: "Boğa LTD",
  email: "bulteninvesting@gmail.com",
};

const LAST_UPDATED = "20 Aralık 2026";

const contactLink = (
  <a href={`mailto:${CONTROLLER.email}`} className="text-blue-700 underline">
    {CONTROLLER.email}
  </a>
);

const SECTIONS = [
  ["veri-sorumlusu", "Veri sorumlusu"],
  ["veriler", "İşlenen kişisel veriler, amaçları ve hukuki sebepleri"],
  ["toplama", "Kişisel verilerin toplanma yöntemi"],
  ["aktarim", "Kişisel verilerin aktarılması"],
  ["bildirimler", "Telefon ve tarayıcı bildirimleri"],
  ["yurt-disi", "Yurt dışına aktarım"],
  ["cerezler", "Çerezler ve tarayıcıda saklanan bilgiler"],
  ["saklama", "Saklama süreleri"],
  ["haklar", "KVKK m. 11 kapsamındaki haklarınız"],
  ["basvuru", "Başvuru yolu"],
] as const;

type Row = { category: string; data: string; purpose: string; basis: string };

const DATA_ROWS: Row[] = [
  {
    category: "İletişim",
    data: "E-posta adresi",
    purpose:
      "Üyelik hesabının açılması ve doğrulanması, giriş ve şifre yenileme bağlantılarının, seçtiğiniz bülten ve haber e-postalarının gönderilmesi, taleplerinize yanıt verilmesi",
    basis:
      "Üyelik sözleşmesinin kurulması ve ifası (m. 5/2-c); e-posta bildirimleri için ayrıca verdiğiniz onay",
  },
  {
    category: "Müşteri işlem",
    data: "Anlık haber, günlük özet ve haftalık rapor tercihleri, seçtiğiniz konu ve kategori filtreleri, takip ettiğiniz şirketler, sonra okumak için kaydettiğiniz haberler, abonelik başlangıç ve bitiş tarihleri, size gönderilen e-postaların gönderim kayıtları",
    purpose:
      "Size yalnızca istediğiniz haberlerin gönderilmesi, aboneliğinizin, takip listenizin ve kaydettiğiniz haberlerin yönetilmesi, aynı haberin size iki kez gönderilmemesi",
    basis: "Üyelik sözleşmesinin ifası (m. 5/2-c)",
  },
  {
    category: "İşlem güvenliği",
    data: "Şifrenizin geri çevrilemez özeti (şifrenin kendisi saklanmaz), oturum ve doğrulama bağlantılarının özetleri, hatalı giriş denemesi sayısı, sunucu kayıtlarındaki IP adresi ve tarayıcı bilgisi",
    purpose:
      "Hesabınıza yalnızca sizin girebilmeniz, yetkisiz girişlerin ve otomatik (bot) kayıtların engellenmesi, sistem güvenliğinin sağlanması",
    basis:
      "Sözleşmenin ifası (m. 5/2-c), veri güvenliğine ilişkin hukuki yükümlülüğümüz (m. 5/2-ç, KVKK m. 12) ve temel hak ve özgürlüklerinize zarar vermemek kaydıyla meşru menfaatimiz (m. 5/2-f)",
  },
  {
    category: "Hukuki işlem",
    data: "E-posta almayı onayladığınız tarih, onay sırasındaki IP adresi, abonelikten çıkış tarihi",
    purpose:
      "E-posta gönderimine onay verdiğinizin ve onayınızı geri aldığınızın ispatı, olası şikâyet ve uyuşmazlıklarda savunma",
    basis:
      "Hukuki yükümlülüğümüzün yerine getirilmesi (m. 5/2-ç) ve bir hakkın tesisi, kullanılması veya korunması (m. 5/2-e)",
  },
];

export default function KvkkPage() {
  return (
    <article className="prose-sm max-w-3xl space-y-5 text-gray-800 [&_h2]:mt-8 [&_h2]:scroll-mt-24 [&_h2]:text-lg [&_h2]:font-semibold">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold">
          Kişisel verilerin işlenmesine ilişkin aydınlatma metni
        </h1>
        <p className="text-sm text-gray-500">Son güncelleme: {LAST_UPDATED}</p>
      </header>

      <p>
        {brand.name} olarak kişisel verilerinizin güvenliğine önem veriyoruz. Bu metin, 6698 sayılı
        Kişisel Verilerin Korunması Kanunu (&quot;KVKK&quot;) m. 10 uyarınca, sitemize üye
        olduğunuzda, e-postayla haber almak istediğinizde ya da şirket takip ettiğinizde hangi
        kişisel verilerinizi, hangi amaçla ve hangi hukuki sebeple işlediğimizi, kimlere
        aktardığımızı ve haklarınızı nasıl kullanabileceğinizi anlatır.
      </p>
      <p>
        Haberleri okumak için üye olmanız gerekmez; üye olmadan siteyi gezdiğinizde sizden hiçbir
        bilgi istemeyiz. Reklam veya ziyaretçi takibi (analitik) çerezi kullanmayız ve verilerinizi
        satmayız.
      </p>

      <nav
        aria-label="İçindekiler"
        className="rounded-xl bg-gray-50 p-4 text-sm ring-1 ring-gray-200"
      >
        <p className="mb-2 font-semibold">İçindekiler</p>
        <ol className="list-decimal space-y-1 pl-5">
          {SECTIONS.map(([id, title]) => (
            <li key={id}>
              <a href={`#${id}`} className="text-blue-700 hover:underline">
                {title}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <h2 id="veri-sorumlusu">1. Veri sorumlusu</h2>
      <p>
        Kişisel verileriniz, veri sorumlusu sıfatıyla <strong>{CONTROLLER.name}</strong> tarafından
        işlenir. Bize {contactLink} adresinden ulaşabilirsiniz.
      </p>

      <h2 id="veriler">2. İşlenen kişisel veriler, amaçları ve hukuki sebepleri</h2>
      <p>
        Yalnızca hizmeti sunmak için gereken verileri işleriz. Adınız, telefonunuz, adresiniz veya
        ödeme bilgileriniz gibi veriler istenmez; özel nitelikli kişisel veri (sağlık, din, siyasi
        görüş vb.) işlenmez.
      </p>
      <div className="overflow-x-auto rounded-xl ring-1 ring-gray-200">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50 text-gray-700">
            <tr>
              <th className="p-3 font-semibold">Veri kategorisi</th>
              <th className="p-3 font-semibold">Veriler</th>
              <th className="p-3 font-semibold">Amaç</th>
              <th className="p-3 font-semibold">Hukuki sebep (KVKK m. 5)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 align-top">
            {DATA_ROWS.map((row) => (
              <tr key={row.category}>
                <td className="p-3 font-medium whitespace-nowrap">{row.category}</td>
                <td className="p-3">{row.data}</td>
                <td className="p-3">{row.purpose}</td>
                <td className="p-3">{row.basis}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        Bültenlerdeki haber özetleri yapay zekâ ile hazırlanır; ancak bu işlem yalnızca haber
        metinleri üzerinde yapılır. Kişisel verileriniz yapay zekâ hizmetlerine gönderilmez ve
        hakkınızda otomatik karar verilmez.
      </p>
      <p>
        Giriş yaptığınızda açabileceğiniz &ldquo;Senin için&rdquo; sayfasındaki haber sırası; takip
        ettiğiniz şirketler, hesabınızda seçtiğiniz konular ve yalnız kendi tarayıcınızda tutulan
        okuma sayacı (bkz.{" "}
        <a href="#cerezler" className="text-blue-700 underline">
          Çerezler
        </a>
        ) kullanılarak, sayfayı her açtığınızda o an hesaplanır. Bu sıra veya bir ilgi profili
        sunucularımızda saklanmaz, başka kimseyle paylaşılmaz ve size yalnızca hangi haberin önce
        gösterileceğini belirler.
      </p>

      <h2 id="toplama">3. Kişisel verilerin toplanma yöntemi</h2>
      <p>Kişisel verileriniz elektronik ortamda, otomatik yollarla şu şekillerde toplanır:</p>
      <ul className="list-disc space-y-1 pl-5">
        <li>
          kayıt, giriş, şifre yenileme ve hesap sayfasındaki formları doldurmanız, şirket takip ve
          haber kaydetme düğmelerini kullanmanız,
        </li>
        <li>size gönderdiğimiz doğrulama ve giriş bağlantılarına tıklamanız,</li>
        <li>
          siteyi kullanırken tarayıcınızın sunucularımıza ilettiği teknik bilgiler (IP adresi,
          tarayıcı türü) ve oturum çereziniz,
        </li>
        <li>{CONTROLLER.email} adresine yazdığınız e-postalar.</li>
      </ul>

      <h2 id="aktarim">4. Kişisel verilerin aktarılması</h2>
      <p>
        Verileriniz yalnızca hizmeti çalıştırmak için kullandığımız ve bizim talimatlarımızla
        çalışan hizmet sağlayıcılarla (veri işleyenler), işlenmeleri gereken ölçüde paylaşılır:
      </p>
      <ul className="list-disc space-y-1 pl-5">
        <li>
          <strong>Google (Gmail)</strong>: e-postaların size gönderilmesi; e-posta adresiniz ve
          e-postanın içeriği.
        </li>
        <li>
          <strong>Vercel</strong>: sitenin barındırılması; site kullanılırken oluşan teknik kayıtlar
          (IP adresi, tarayıcı bilgisi) ve formlarla gönderdiğiniz bilgiler.
        </li>
        <li>
          <strong>Neon</strong>: veritabanı (sunucular Frankfurt, Almanya); bu metinde sayılan
          üyelik verilerinin tamamı.
        </li>
        <li>
          <strong>Upstash</strong>: geçici iş kuyruğu (sunucular Frankfurt, Almanya); e-posta
          gönderim işleri sırasında kısa süreli olarak e-posta adresiniz; &quot;Yapay zekâya
          sor&quot; kutusunun soru önbelleği ve istek sayaçları.
        </li>
        <li>
          <strong>GitHub (Actions)</strong>: haberlerin toplandığı ve e-postaların gönderildiği
          zamanlanmış işlerin çalıştırılması; gönderim sırasında e-posta adresiniz ve tercihleriniz,
          bildirimleri açtıysanız bildirim kaydınız.
        </li>
      </ul>
      <p>
        Bunların dışında verileriniz, yalnızca kanunen yetkili kamu kurum ve kuruluşlarının usulüne
        uygun talebi hâlinde ve talep edilen ölçüde paylaşılır (KVKK m. 8/2-a, m. 5/2-ç).
        Verileriniz reklam, pazarlama veya başka herhangi bir amaçla üçüncü kişilere satılmaz ya da
        kiralanmaz.
      </p>
      <p>
        <strong>Üçüncü taraf içerik:</strong> Şirket sayfalarındaki hisse grafiği TradingView
        tarafından sağlanır ve tarayıcınıza doğrudan TradingView sunucularından yüklenir. Bu sırada
        TradingView, IP adresiniz gibi teknik bilgileri kendi gizlilik politikasına göre ve kendi
        sorumluluğunda işleyebilir. Hisse fiyatları ve şirket bilançoları ise sunucularımız
        tarafından herkese açık kaynaklardan (Yahoo Finance, ABD SEC) alınır; bu sırada sizinle
        ilgili hiçbir bilgi paylaşılmaz.
      </p>
      <p>
        <strong>Yapay zekâya sor:</strong> Şirket sayfalarındaki &quot;Yapay zekâya sor&quot;
        kutusuna yazdığınız soru, yanıtın üretilmesi için Google&apos;a (Gemini API, ücretsiz
        katman) gönderilir; sorudan çıkarılan birkaç arama kelimesi de haber bulmak için herkese
        açık GDELT haber arşivinde ve Vikipedi&apos;de aranır; soruyla birlikte adınız, e-posta
        adresiniz veya IP adresiniz gönderilmez. Google ücretsiz katmanda gönderilen metni kendi
        ürünlerini geliştirmek için kullanabileceğinden bu kutuya kişisel bilgi yazmayınız. Aynı
        soru yeniden sorulduğunda Google&apos;a tekrar gitmemek için soru ve yanıt en çok 6 saat
        Upstash&apos;te saklanır. Kötüye kullanımı önlemek için IP adresinizin geri döndürülemez
        özeti (açık hâli değil) ve soru sayınız en çok 24 saat tutulup kendiliğinden silinir. Haber
        sayfalarındaki &quot;Bu haber hakkında yapay zekâya sor&quot; kutusu da aynı şekilde
        çalışır: soru, haberin özetiyle birlikte Google&apos;a (Gemini API) gönderilir, internette
        arama yapılmaz; soru ve yanıt en çok 24 saat Upstash&apos;te saklanır. Haberlerdeki
        &quot;Kolay dille anlat&quot; düğmesinde yalnız haberin özeti Google&apos;a gönderilir;
        sizinle ilgili bir bilgi gönderilmez, üretilen sade metin herkes için ortaktır.
      </p>

      <h2 id="bildirimler">5. Telefon ve tarayıcı bildirimleri</h2>
      <p>
        Siteyi telefonunuza kurup ya da tarayıcınızda{" "}
        <Link href="/uygulama" className="text-blue-700 underline">
          &quot;Bildirimleri aç&quot;
        </Link>{" "}
        düğmesine basıp izin verdiğinizde, piyasayı çok etkileyebilecek (&quot;Çok önemli&quot;)
        haberler için cihazınıza anlık bildirim gönderilir. Bu hizmet isteğe bağlıdır ve üyelik
        gerektirmez.
      </p>
      <ul className="list-disc space-y-1 pl-5">
        <li>
          <strong>İşlenen veriler:</strong> tarayıcınızın bildirim için oluşturduğu adres (push
          adresi) ve bildirimlerin şifrelenmesini sağlayan anahtarlar, kaydın oluşturulma ve son
          bildirim tarihleri. Adınız, e-posta adresiniz veya IP adresiniz bu kayıtla birlikte
          saklanmaz ve kayıt üyelik hesabınızla ilişkilendirilmez.
        </li>
        <li>
          <strong>Amaç ve hukuki sebep:</strong> istediğiniz bildirimlerin cihazınıza iletilmesi;
          açık rızanız (m. 5/1), yani tarayıcınızın sorduğu bildirim iznini vermeniz.
        </li>
        <li>
          <strong>Aktarım:</strong> bildirim, tarayıcınızın kendi bildirim servisi üzerinden
          iletilir: Chrome, Edge, Samsung Internet ve Android için Google (Firebase Cloud
          Messaging), iPhone, iPad ve Safari için Apple, Firefox için Mozilla, Windows için
          Microsoft. Bu servislere yalnızca bildirimin şifrelenmiş içeriği (haber başlığı ve kısa
          özet) ve push adresiniz iletilir.
        </li>
        <li>
          <strong>Saklama ve geri alma:</strong> kayıt, bildirimleri kapatana kadar saklanır.
          &quot;Bildirimleri kapat&quot; düğmesine bastığınızda, tarayıcı ya da telefon ayarlarından
          izni kaldırdığınızda veya uygulamayı sildiğinizde kayıt silinir (izin kaldırıldığında
          bildirim servisi adresin geçersiz olduğunu bildirir ve kayıt ilk gönderimde silinir).
        </li>
      </ul>

      <h2 id="yurt-disi">6. Yurt dışına aktarım</h2>
      <p>
        Yukarıdaki hizmet sağlayıcıların bir kısmının merkezi veya sunucuları yurt dışındadır
        (Google, Vercel ve GitHub için ağırlıklı olarak ABD; Neon ve Upstash için Almanya; bildirim
        servisleri için Google, Apple, Mozilla ve Microsoft). Bu nedenle kişisel verileriniz, KVKK
        m. 9&apos;da öngörülen usul ve güvencelere uygun olarak yurt dışına aktarılabilir.
      </p>

      <h2 id="cerezler">7. Çerezler ve tarayıcıda saklanan bilgiler</h2>
      <p>Sitemizde yalnızca sitenin çalışması için zorunlu olan çerez ve kayıtlar kullanılır:</p>
      <ul className="list-disc space-y-1 pl-5">
        <li>
          <strong>bulten_uye</strong> (zorunlu çerez): giriş yaptığınızda oturumunuzu açık tutar.
          Rastgele bir anahtar içerir, en fazla 90 gün saklanır ve çıkış yaptığınızda silinir.
        </li>
        <li>
          <strong>Tema tercihi</strong> (tarayıcı belleği): açık veya koyu temayı seçtiyseniz bu
          tercih yalnızca kendi tarayıcınızda tutulur, sunucularımıza gönderilmez.
        </li>
        <li>
          <strong>Kurulum şeridi</strong> (tarayıcı belleği): ana sayfadaki &quot;telefonuna
          kur&quot; şeridini kapattığınızda bu tercih yalnızca kendi tarayıcınızda tutulur.
        </li>
        <li>
          <strong>bulten_ilgi</strong> (işlevsel çerez, yalnız giriş yapan üyelerde): &ldquo;Senin
          için&rdquo; sırası için açtığınız haberlerin yalnız kategorilerini ve kaçar kez okunduğunu
          sayar (ör. &ldquo;donanım: 5&rdquo;). Hangi haberi okuduğunuz tutulmaz; çerez sunucumuza
          yalnız sayfa açılırken gelir ve kaydedilmez. En fazla 180 gün saklanır, çıkış yaptığınızda
          silinir. &ldquo;Senin için&rdquo; sayfasındaki &ldquo;Okuduğum konuları hatırla&rdquo;
          kutusuyla kapatabilir ya da sıfırlayabilirsiniz.
        </li>
        <li>
          <strong>Okuma serisi</strong> (tarayıcı belleği): üst üste kaç gün haber okuduğunuzu
          gösteren rozet için yalnız son okuma gününüz, seri uzunluğu ve en uzun seriniz kendi
          tarayıcınızda tutulur. Hangi haberi okuduğunuz tutulmaz ve bu bilgi sunucularımıza
          gönderilmez. Başlıktaki rozete tıklayıp &ldquo;Seriyi sil&rdquo; ile silebilirsiniz.
        </li>
        <li>
          <strong>Service worker</strong>: siteyi uygulama gibi kurabilmeniz ve bildirimlerin
          gösterilebilmesi için tarayıcınıza küçük bir betik kaydedilir. Sayfaları veya kişisel
          bilgilerinizi saklamaz.
        </li>
      </ul>
      <p>
        Reklam, analitik veya sosyal medya takip çerezi kullanmayız. Zorunlu çerezler hizmetin
        sunulması için gerekli olduğundan açık rızanıza bağlı değildir; tarayıcınızın ayarlarından
        çerezleri silebilirsiniz, ancak bu durumda oturumunuz kapanır.
      </p>
      <p>
        Sitenin ne kadar okunduğunu görmek için her sayfa açıldığında yalnızca o sayfanın adresi
        (ör. açılan haberin bağlantısı) sunucumuza bildirilir ve o günün toplam görüntülenme sayısı
        bir artırılır. Bu sayım için çerez kullanılmaz; IP adresiniz, tarayıcı bilginiz veya
        hesabınız bu sayılarla ilişkilendirilmez ve saklanmaz. Tutulan sayılar sizi tanımlamaya
        elverişli olmadığından kişisel veri değildir. Haberlerin bu toplam sayıları, sitedeki
        &quot;En çok okunanlar&quot; listesinde herkese açık olarak gösterilir.
      </p>

      <h2 id="saklama">8. Saklama süreleri</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>
          Üyelik ve tercih verileriniz, üyeliğiniz devam ettiği sürece saklanır.{" "}
          <Link href="/hesabim#sil" className="text-blue-700 underline">
            Hesabım
          </Link>{" "}
          sayfasındaki &ldquo;Hesabımı sil&rdquo; düğmesiyle hesabınızı istediğiniz an
          silebilirsiniz. Şifrenizi girip onayladığınızda e-posta adresiniz, şifreniz, abonelik ve
          konu tercihleriniz, takip ettiğiniz şirketler, kaydettiğiniz haberler, açık oturumlarınız,
          e-posta onay ve gönderim kayıtlarınız hemen ve kalıcı olarak silinir. Daha önce
          gönderdiğiniz haber şikayetleri, haberin denetimi için hesabınızla bağı koparılarak
          (anonim hâlde) kalır.
        </li>
        <li>
          E-posta doğrulama ve giriş bağlantıları 1 saat, oturumlar en fazla 90 gün geçerlidir;
          süresi dolan kayıtlar işe yaramaz hâle gelir ve periyodik olarak temizlenir.
        </li>
        <li>
          Abonelikten çıktığınızda (hesabınızı silmeden) size e-posta göndermeyi hemen durdururuz.
          E-posta onayınıza ve çıkışınıza ilişkin kayıtlar, ilgili mevzuatın öngördüğü süre boyunca
          (onayın sona ermesinden itibaren 3 yıl) ispat amacıyla saklanır; hesabınızı silerseniz bu
          kayıtlar da silinir.
        </li>
        <li>
          Bize yazdığınız e-postalar, talebiniz sonuçlandıktan sonra olası uyuşmazlıklar için
          gereken süre boyunca saklanır.
        </li>
      </ul>
      <p>
        Saklama süresi dolan veriler, KVKK m. 7 ve Kişisel Verilerin Silinmesi, Yok Edilmesi veya
        Anonim Hale Getirilmesi Hakkında Yönetmelik uyarınca silinir, yok edilir veya anonim hâle
        getirilir.
      </p>

      <h2 id="haklar">9. KVKK m. 11 kapsamındaki haklarınız</h2>
      <p>Veri sorumlusuna başvurarak:</p>
      <ol className="list-[lower-alpha] space-y-1 pl-5">
        <li>kişisel verilerinizin işlenip işlenmediğini öğrenme,</li>
        <li>işlenmişse buna ilişkin bilgi talep etme,</li>
        <li>işlenme amacını ve bunların amacına uygun kullanılıp kullanılmadığını öğrenme,</li>
        <li>yurt içinde veya yurt dışında aktarıldığı üçüncü kişileri bilme,</li>
        <li>eksik veya yanlış işlenmişse düzeltilmesini isteme,</li>
        <li>KVKK m. 7&apos;deki şartlar çerçevesinde silinmesini veya yok edilmesini isteme,</li>
        <li>
          (e) ve (f) bentleri uyarınca yapılan işlemlerin, verilerin aktarıldığı üçüncü kişilere
          bildirilmesini isteme,
        </li>
        <li>
          işlenen verilerin münhasıran otomatik sistemler vasıtasıyla analiz edilmesi suretiyle
          aleyhinize bir sonucun ortaya çıkmasına itiraz etme,
        </li>
        <li>
          kanuna aykırı olarak işlenmesi sebebiyle zarara uğramanız hâlinde zararın giderilmesini
          talep etme
        </li>
      </ol>
      <p>haklarına sahipsiniz.</p>
      <p>
        Bazı işlemleri başvuru yapmadan kendiniz de yapabilirsiniz: Haber tercihlerinizi, takip
        ettiğiniz şirketleri ve kaydettiğiniz haberleri{" "}
        <Link href="/hesabim" className="text-blue-700 underline">
          Hesabım
        </Link>{" "}
        sayfasından değiştirebilir, her e-postanın altındaki bağlantıyla tek tıkla abonelikten
        çıkabilir, aynı sayfadaki &ldquo;Hesabımı sil&rdquo; düğmesiyle hesabınızı ve tüm kişisel
        verilerinizi kalıcı olarak silebilirsiniz.
      </p>

      <h2 id="basvuru">10. Başvuru yolu</h2>
      <p>
        Haklarınıza ilişkin taleplerinizi, Veri Sorumlusuna Başvuru Usul ve Esasları Hakkında Tebliğ
        uyarınca, sitemizde kayıtlı e-posta adresinizden {contactLink} adresine e-posta göndererek
        ya da kayıtlı elektronik posta (KEP) adresi, güvenli elektronik imza veya mobil imza
        kullanarak iletebilirsiniz. Başvurunuzda adınızı, soyadınızı, sitede kayıtlı e-posta
        adresinizi ve talebinizi açıkça belirtmeniz gerekir; kimliğinizi doğrulamak için ek bilgi
        isteyebiliriz.
      </p>
      <p>
        Başvurunuz, niteliğine göre en kısa sürede ve en geç 30 gün içinde ücretsiz olarak
        sonuçlandırılır. İşlemin ayrıca bir maliyet gerektirmesi hâlinde Kişisel Verileri Koruma
        Kurulu&apos;nca belirlenen tarifedeki ücret alınabilir. Başvurunuzun reddedilmesi, verilen
        cevabı yetersiz bulmanız veya süresinde cevap verilmemesi hâlinde Kişisel Verileri Koruma
        Kurulu&apos;na şikâyette bulunabilirsiniz.
      </p>

      <p className="border-t border-gray-200 pt-4 text-sm text-gray-500">
        Bu metin, veri işleme faaliyetlerimizde değişiklik oldukça güncellenir. Güncel sürüm her
        zaman bu sayfada yayımlanır.
      </p>
    </article>
  );
}
