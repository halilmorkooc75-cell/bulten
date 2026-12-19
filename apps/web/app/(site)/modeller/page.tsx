import type { Metadata } from "next";
import { brand } from "@bulten/email-templates";
import { ModelCompareTable } from "@/components/site/model-compare-table";
import { CHECKED_AT, MODELS, PROVIDERS } from "@/lib/site/model-compare";

export const metadata: Metadata = {
  title: "Yapay zekâ modelleri karşılaştırma",
  description: `Claude, GPT, Gemini, Grok, DeepSeek ve Mistral modellerinin fiyat, hız, bağlam uzunluğu ve yetenekleri yan yana. ${brand.name}.`,
  alternates: { canonical: "/modeller" },
};

function formatDate(iso: string, locale: string) {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString(locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export default function ModelComparePage() {
  return (
    <section translate="no" className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">
          <span className="copy-tr">Model karşılaştırma</span>
          <span className="copy-en">Model comparison</span>
        </h1>
        <p className="text-gray-700">
          <span className="copy-tr">
            {PROVIDERS.length} şirketin {MODELS.length} güncel büyük dil modeli fiyat, hız, bağlam
            uzunluğu ve yetenek açısından yan yana. Bütün değerler şirketlerin kendi resmî
            sayfalarından alındı.
          </span>
          <span className="copy-en">
            {MODELS.length} current large language models from {PROVIDERS.length} companies, side by
            side on price, speed, context length and capabilities. Every value comes from the
            companies&apos; own official pages.
          </span>
        </p>
        <p className="inline-block rounded-lg bg-gray-100 px-3 py-1 text-sm font-medium text-gray-800">
          <span className="copy-tr">Son kontrol: {formatDate(CHECKED_AT, "tr-TR")}</span>
          <span className="copy-en">Last checked: {formatDate(CHECKED_AT, "en-US")}</span>
        </p>
      </header>

      <ModelCompareTable />

      <div className="space-y-3 text-sm text-gray-600">
        <h2 className="text-base font-semibold text-gray-900">
          <span className="copy-tr">Nasıl okunur?</span>
          <span className="copy-en">How to read it</span>
        </h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <span className="copy-tr">
              Fiyatlar ABD doları, 1 milyon token başına, standart (anlık) API fiyatıdır. 1 milyon
              token kabaca 700 bin İngilizce kelimeye denk gelir. Toplu işlem ve önbellek
              indirimleri dahil değildir.
            </span>
            <span className="copy-en">
              Prices are in US dollars per 1 million tokens at the standard (real-time) API rate. 1
              million tokens is roughly 700,000 English words. Batch and caching discounts are not
              included.
            </span>
          </li>
          <li>
            <span className="copy-tr">
              Bağlam, modelin tek seferde okuyabildiği en uzun metindir (token).
            </span>
            <span className="copy-en">
              Context is the longest text the model can read at once (in tokens).
            </span>
          </li>
          <li>
            <span className="copy-tr">
              Hız sınıfı bağımsız bir ölçüm değildir. Anthropic göreli gecikmeyi kendi tablosunda
              veriyor; diğer şirketler sayı vermediği için sınıf, şirketin modeli tanımlarken
              kullandığı ifadeden çıkarıldı.
            </span>
            <span className="copy-en">
              The speed tier is not an independent measurement. Anthropic publishes relative latency
              in its own table; the other companies publish no numbers, so their tier is taken from
              how they describe the model.
            </span>
          </li>
          <li>
            <span className="copy-tr">
              Fiyatlar sık değişir. Bir modeli kullanmadan önce şirketin güncel fiyat sayfasına
              bakın.
            </span>
            <span className="copy-en">
              Prices change often. Check the company&apos;s current pricing page before you use a
              model.
            </span>
          </li>
        </ul>

        <h2 className="pt-2 text-base font-semibold text-gray-900">
          <span className="copy-tr">Kaynaklar</span>
          <span className="copy-en">Sources</span>
        </h2>
        <ul className="space-y-1">
          {PROVIDERS.map((p) => (
            <li key={p.id}>
              <span className="font-medium text-gray-800">{p.name}:</span>{" "}
              {p.sources.map((s, i) => (
                <span key={s.url}>
                  {i > 0 && " · "}
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-700 hover:underline"
                  >
                    {s.label}
                  </a>
                </span>
              ))}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
