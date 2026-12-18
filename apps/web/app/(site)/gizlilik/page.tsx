import type { Metadata } from "next";
import { brand } from "@bulten/email-templates";

export const metadata: Metadata = { title: "Gizlilik ve KVKK aydınlatma metni" };

/**
 * Veri sorumlusu bilgileri site sahibinden alındı (2026-12-18). Metnin bir
 * hukukçuya kontrol ettirilmesi önerilir.
 */
const CONTROLLER = {
  name: "Boğa LTD",
  email: "bulteninvesting@gmail.com",
};

const contactLink = (
  <a href={`mailto:${CONTROLLER.email}`} className="text-blue-700 underline">
    {CONTROLLER.email}
  </a>
);

export default function PrivacyPage() {
  return (
    <article className="prose-sm space-y-5 text-gray-800 [&_h2]:mt-6 [&_h2]:text-lg [&_h2]:font-semibold">
      <h1 className="text-2xl font-semibold">Gizlilik ve KVKK aydınlatma metni</h1>
      <p>
        6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK) uyarınca, {brand.name} bülten
        aboneliği kapsamında işlenen kişisel verileriniz hakkında sizi bilgilendirmek isteriz.
      </p>

      <h2>Veri sorumlusu</h2>
      <p>
        {CONTROLLER.name}. Bize {contactLink} adresinden e-postayla ulaşabilirsiniz.
      </p>

      <h2>Hangi verileri işliyoruz?</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>E-posta adresiniz,</li>
        <li>
          hesap oluşturduysanız şifrenizin geri çevrilemez özeti (şifrenin kendisi saklanmaz) ve
          oturumunuzu açık tutan çerez,
        </li>
        <li>
          haftalık bülten ya da anlık haber tercihiniz ve seçtiğiniz konu/kategori filtreleri,
        </li>
        <li>
          abonelik ve onay tarihleriniz ile onay sırasındaki IP adresiniz (rızanızın kanıtı olarak),
        </li>
        <li>bültenlerimizin size ulaşıp ulaşmadığı ve açılıp tıklandığı bilgisi.</li>
      </ul>

      <h2>Hangi amaçla ve hangi hukuki sebeple?</h2>
      <p>
        Verilerinizi yalnızca size haftalık bülteni ya da seçtiğiniz konulardaki anlık haberleri
        göndermek, aboneliğinizi yönetmek ve gönderim kalitesini ölçmek amacıyla, açık rızanıza
        (KVKK m. 5/1) dayanarak işliyoruz. Ticari elektronik ileti onayınız çift onay yöntemiyle
        alınır.
      </p>

      <h2>Kimlere aktarıyoruz?</h2>
      <p>
        E-postalar, yurt dışında sunucuları bulunan e-posta hizmeti sağlayıcımız (Google Gmail)
        aracılığıyla gönderilir. Bu aktarım da açık rızanıza dayanır. Verileriniz başka hiçbir
        üçüncü kişiyle paylaşılmaz ve satılmaz.
      </p>

      <h2>Üçüncü taraf içerikler</h2>
      <p>
        Şirket sayfalarındaki hisse grafiği TradingView tarafından sağlanır ve tarayıcınıza doğrudan
        TradingView sunucularından yüklenir. Bu sırada TradingView, IP adresiniz gibi teknik
        bilgileri kendi gizlilik politikasına göre işleyebilir. Hisse fiyatları ve şirket
        bilançoları sunucularımız tarafından herkese açık kaynaklardan (Yahoo Finance, ABD SEC)
        alınır; bu sırada sizinle ilgili hiçbir bilgi paylaşılmaz.
      </p>

      <h2>Ne kadar süre saklıyoruz?</h2>
      <p>
        Abonelikten çıktığınızda size e-posta göndermeyi hemen durdururuz. Rıza ve çıkış kayıtlarını
        yasal yükümlülüklerimiz için gereken süre boyunca saklarız.
      </p>

      <h2>Haklarınız</h2>
      <p>
        KVKK m. 11 kapsamında verilerinizin işlenip işlenmediğini öğrenme, düzeltilmesini veya
        silinmesini isteme ve rızanızı geri alma haklarına sahipsiniz. Her bültenin altındaki
        bağlantıyla tek tıkla abonelikten çıkabilir ya da diğer talepleriniz için {contactLink}{" "}
        adresine yazabilirsiniz.
      </p>
    </article>
  );
}
