import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { brand } from "@bulten/email-templates";

export const metadata: Metadata = {
  title: "Hakkında",
  description: `${brand.name} nedir, nasıl çalışır, kim yayımlar? Yapay zekâ haberlerini Türkçe özetleyen haber ve bülten sitesi hakkında bilgiler.`,
  alternates: { canonical: "/hakkinda" },
};

/** Site sahibi bilgileri KVKK sayfasıyla aynı (2026-12-18); telefon bilinçli olarak yazılmıyor. */
const OWNER = {
  name: "Boğa LTD",
  email: "bulteninvesting@gmail.com",
};

const mail = (
  <a href={`mailto:${OWNER.email}`} className="text-blue-700 underline">
    {OWNER.email}
  </a>
);

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold text-black">{title}</h2>
      <div className="space-y-3 text-gray-700">{children}</div>
    </section>
  );
}

const FEATURES: { href: string; title: string; text: string }[] = [
  {
    href: "/",
    title: "Haberler",
    text: "Dünyanın önde gelen kaynaklarından yapay zekâ haberleri, Türkçe özetleriyle.",
  },
  {
    href: "/bultenler",
    title: "Bülten arşivi",
    text: "E-postayla gönderilen haftalık bültenlerin tamamı.",
  },
  {
    href: "/sirketler",
    title: "AI şirketleri",
    text: "Yapay zekâ şirketlerinin profilleri, hisse grafikleri ve çeyreklik raporları.",
  },
  {
    href: "/takvim",
    title: "Takvim",
    text: "Duyurulan ve beklenen yapay zekâ modellerinin çıkış tarihleri.",
  },
  {
    href: "/sozluk",
    title: "Sözlük",
    text: "LLM, token, GPU gibi yapay zekâ terimlerinin sade Türkçe açıklamaları.",
  },
  {
    href: "/ai-tarihi",
    title: "AI tarihi",
    text: "Yeni başlayanlar için 1950'den bugüne yapay zekânın kısa tarihi.",
  },
];

export default function AboutPage() {
  return (
    <article className="max-w-3xl space-y-10">
      <header className="flex items-center gap-6">
        <span
          aria-hidden="true"
          className="flex h-28 w-28 shrink-0 items-center justify-center rounded-2xl bg-blue-600 sm:h-36 sm:w-36 dark:bg-blue-200"
        >
          <img
            src="/hakkinda-virgul.png"
            alt=""
            width={248}
            height={400}
            className="h-3/5 w-auto"
          />
        </span>
        <div className="space-y-2">
          <p className="text-sm font-semibold text-blue-600">Hakkımızda</p>
          <h1 className="text-3xl font-bold tracking-tight text-black">{brand.name} hakkında</h1>
          <p className="text-gray-600">
            {brand.name}, yapay zekâ dünyasındaki gelişmeleri tek bir yerde toplayan, Türkçe
            özetleyen ve isteyenlere e-postayla ulaştıran bağımsız bir haber ve bülten sitesidir.
          </p>
        </div>
      </header>

      <Section title="Misyonumuz">
        <p>
          Yapay zekâ çok hızlı değişiyor ve önemli haberlerin çoğu İngilizce yayımlanıyor. Amacımız,
          bu gelişmeleri herkesin birkaç dakikada okuyup anlayabileceği sade bir Türkçeyle,
          kaynağını açıkça göstererek sunmak.
        </p>
      </Section>

      <Section title="Neler bulabilirsiniz?">
        <ul className="grid gap-3 sm:grid-cols-2">
          {FEATURES.map((f) => (
            <li key={f.href} className="rounded-lg border border-gray-200 p-4">
              <Link href={f.href} className="font-semibold text-blue-700 hover:underline">
                {f.title}
              </Link>
              <p className="mt-1 text-sm text-gray-600">{f.text}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Nasıl çalışıyoruz?">
        <ol className="list-decimal space-y-2 pl-5">
          <li>
            Haberler, güvenilir haber siteleri, şirket blogları ve resmî duyurulardan gün boyunca
            otomatik olarak toplanır.
          </li>
          <li>
            Aynı olayı anlatan haberler tek başlık altında birleştirilir; böylece aynı haberi
            defalarca okumazsınız.
          </li>
          <li>
            Her haber yapay zekâ tarafından Türkçe olarak özetlenir: &ldquo;Ne oldu?&rdquo;,
            &ldquo;Neden önemli?&rdquo; ve &ldquo;Yapay zekâ görüşü&rdquo; bölümleri bu şekilde
            hazırlanır.
          </li>
          <li>
            Her haberin altında orijinal kaynağın adı ve bağlantısı yer alır. Ayrıntı ve doğrulama
            için her zaman orijinal kaynağı okumanızı öneririz.
          </li>
        </ol>
      </Section>

      <Section title="Yayın ilkelerimiz">
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Kaynak gösterme:</strong> Her haber, alındığı kaynağa bağlantı verir. Haberin
            tüm hakları kaynağına aittir; biz yalnızca kısa bir özet sunarız.
          </li>
          <li>
            <strong>Tarafsızlık:</strong> Hiçbir şirketten haber yayımlamak ya da yayımlamamak için
            ücret almayız.
          </li>
          <li>
            <strong>Düzeltme:</strong> Yapay zekâ özetleri hata içerebilir. Yanlış ya da uygunsuz
            bulduğunuz bir haberi, haber sayfasındaki &ldquo;Şikayet et&rdquo; bağlantısıyla ya da
            e-postayla bize bildirebilirsiniz; inceleyip düzeltiriz veya kaldırırız.
          </li>
        </ul>
      </Section>

      <Section title="Gizlilik">
        <p>
          Yalnızca hizmeti sunmak için gereken bilgileri (örneğin abonelik için e-posta adresinizi)
          saklarız ve bilgilerinizi kimseye satmayız. Ayrıntılar için{" "}
          <Link href="/kvkk" className="text-blue-700 underline">
            KVKK aydınlatma metnimizi
          </Link>{" "}
          okuyabilirsiniz.
        </p>
      </Section>

      <Section title="Künye ve iletişim">
        <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-2">
          <dt className="font-semibold text-black">Yayıncı</dt>
          <dd>{OWNER.name}</dd>
          <dt className="font-semibold text-black">E-posta</dt>
          <dd>{mail}</dd>
        </dl>
        <p>Öneri, iş birliği, düzeltme ve tüm sorularınız için bize e-postayla ulaşabilirsiniz.</p>
      </Section>

      <section
        aria-labelledby="yasal-uyari"
        className="space-y-3 rounded-lg border border-blue-200 bg-blue-50 p-5 text-gray-800"
      >
        <h2 id="yasal-uyari" className="text-lg font-semibold text-blue-700">
          Yasal uyarı
        </h2>
        <p>
          <strong>
            Bu sitede yer alan hiçbir bilgi, yorum ya da tavsiye yatırım tavsiyesi değildir.
          </strong>{" "}
          Haberler, özetler, yapay zekâ görüşleri, hisse grafikleri ve finansal tablolar yalnızca
          genel bilgilendirme amaçlıdır. Yatırım danışmanlığı hizmeti; aracı kurumlar, portföy
          yönetim şirketleri ve yatırım danışmanlığı yetkisi olan kuruluşlarla müşteri arasında
          imzalanacak sözleşme çerçevesinde, kişiye özel olarak sunulur. Burada yer alan bilgilere
          dayanarak alım satım kararı vermek beklentilerinize uygun sonuçlar doğurmayabilir; bu
          bilgilerin kullanılmasından doğabilecek zararlardan {brand.name} sorumlu tutulamaz.
        </p>
        <p>
          <strong>Bu site yapay zekâ tarafından yapılmıştır.</strong> Sitenin yazılımı ve tasarımı
          yapay zekâ ile oluşturulmuştur; haber özetleri ve yorumlar da yapay zekâ tarafından
          otomatik olarak hazırlanır. Bu nedenle içerikler hata ya da eksiklik içerebilir.
        </p>
      </section>
    </article>
  );
}
