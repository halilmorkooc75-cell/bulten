import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Yapay zekânın kısa tarihi",
  description:
    "Yapay zekâyı en baştan öğrenmek isteyenler için: 1950'den bugüne yapay zekânın gelişimi 20 satırda.",
  alternates: { canonical: "/ai-tarihi" },
};

/** Yeni başlayanlar için özet: en az 12, en fazla 25 satır olmalı. */
const MILESTONES: { year: string; text: string }[] = [
  {
    year: "1950",
    text: "Alan Turing \u201cMakineler düşünebilir mi?\u201d diye sorar ve bugün Turing Testi denen ölçütü önerir.",
  },
  {
    year: "1956",
    text: "Dartmouth toplantısında \u201cyapay zekâ\u201d adı ilk kez kullanılır; alan resmen doğar.",
  },
  {
    year: "1958",
    text: "Frank Rosenblatt, beyindeki sinir hücrelerinden esinlenen ilk öğrenen ağ Perceptron'u yapar.",
  },
  {
    year: "1966",
    text: "ELIZA adlı program, basit kalıplarla insanla yazışan ilk sohbet botlarından biri olur.",
  },
  {
    year: "1970'ler",
    text: "Beklentiler karşılanamayınca destek kesilir; bu döneme \u201cilk yapay zekâ kışı\u201d denir.",
  },
  {
    year: "1980'ler",
    text: "Uzmanların bilgisini kurallara döken \u201cuzman sistemler\u201d şirketlerde yaygınlaşır.",
  },
  {
    year: "1986",
    text: "Geri yayılım (backpropagation) yöntemi, çok katmanlı sinir ağlarının eğitilmesini sağlar.",
  },
  {
    year: "1997",
    text: "IBM'in Deep Blue bilgisayarı dünya satranç şampiyonu Garry Kasparov'u yener.",
  },
  {
    year: "2000'ler",
    text: "İnternetle birlikte veri patlar; makine öğrenmesi arama ve öneri sistemlerine girer.",
  },
  {
    year: "2012",
    text: "AlexNet, ekran kartlarıyla (GPU) eğitilen derin öğrenmenin gücünü gösterir; yeni çağ başlar.",
  },
  {
    year: "2014",
    text: "Gerçeğe benzeyen görüntüler üretebilen GAN'lar ortaya çıkar; üretken yapay zekânın ilk adımı.",
  },
  {
    year: "2016",
    text: "DeepMind'ın AlphaGo'su, satrançtan çok daha karmaşık Go oyununda dünya şampiyonunu yener.",
  },
  {
    year: "2017",
    text: "Google araştırmacıları \u201cTransformer\u201d mimarisini yayımlar; bugünkü dil modellerinin temeli budur.",
  },
  {
    year: "2018",
    text: "BERT ve ilk GPT modelleri, devasa metinlerle önceden eğitilen dil modelleri dönemini açar.",
  },
  {
    year: "2020",
    text: "GPT-3 tek bir modelin yazı, çeviri ve kod gibi pek çok işi yapabildiğini gösterir; AlphaFold protein yapılarını çözer.",
  },
  {
    year: "2022",
    text: "Metinden görsel üreten araçlar (DALL\u00b7E, Midjourney) ve ChatGPT çıkar; yapay zekâ herkesin cebine girer.",
  },
  {
    year: "2023",
    text: "GPT-4, Claude ve Gemini gibi modeller yarışa girer; yapay zekâ metnin yanında görselleri de anlamaya başlar.",
  },
  {
    year: "2024",
    text: "Düşünerek adım adım çözen \u201cakıl yürüten\u201d modeller ve açık kaynak modeller hızla gelişir.",
  },
  {
    year: "2025",
    text: "Yapay zekâ ajanları kod yazmak, araştırma yapmak gibi çok adımlı işleri kendi başına üstlenmeye başlar.",
  },
  {
    year: "Bugün",
    text: "Odak; daha güvenli, daha ucuz ve gerçek işlerde güvenilir yapay zekâ sistemleri kurmak.",
  },
];

export default function AiHistoryPage() {
  return (
    <article className="space-y-6">
      <header className="space-y-2">
        <p className="text-sm font-semibold text-blue-600">Yeni başlayanlar için</p>
        <h1 className="text-3xl font-bold tracking-tight text-black">Yapay zekânın kısa tarihi</h1>
        <p className="max-w-2xl text-gray-600">
          Yapay zekâyı en baştan öğrenmek isteyenler için 1950&apos;den bugüne en önemli adımlar,
          her biri tek satırda.
        </p>
      </header>
      <ol className="relative space-y-3 border-l-2 border-blue-200 pl-6">
        {MILESTONES.map((m) => (
          <li key={m.year} className="relative">
            <span
              aria-hidden="true"
              className="absolute -left-[31px] top-1.5 h-3 w-3 rounded-full bg-blue-600"
            />
            <span className="mr-2 inline-block min-w-20 font-semibold text-black">{m.year}</span>
            <span className="text-gray-700">{m.text}</span>
          </li>
        ))}
      </ol>
      <p className="text-sm text-gray-500">
        Bugünkü gelişmeleri takip etmek için{" "}
        <Link href="/" className="text-blue-600 hover:underline">
          son haberlere
        </Link>{" "}
        ve{" "}
        <Link href="/sirketler" className="text-blue-600 hover:underline">
          yapay zekâ şirketlerine
        </Link>{" "}
        göz atabilirsiniz.
      </p>
    </article>
  );
}
