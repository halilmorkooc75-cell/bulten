import Link from "next/link";
import { formatDateTime } from "@/components/site/format";
import { SourceCompareAi } from "@/components/site/source-compare-ai";
import { firstReporterId, type Coverage } from "@/lib/site/source-compare-core";

/**
 * Haber sayfasındaki "Kaynak karşılaştırması": aynı olayı anlatan kaynaklar
 * yan yana sütunlarda (telefonda alt alta). Her sütunda kaynağın özgün
 * başlığı ve metninden kısa alıntı; en erken yayımlayan "İlk duyuran" etiketi alır.
 */
export function SourceCompare({ slug, columns }: { slug: string; columns: Coverage[] }) {
  if (columns.length < 2) return null;
  const first = firstReporterId(columns);
  return (
    <section
      id="kaynak-karsilastirmasi"
      aria-labelledby="kaynak-karsilastirmasi-baslik"
      className="scroll-mt-6 space-y-4"
    >
      <div className="space-y-1">
        <h2
          id="kaynak-karsilastirmasi-baslik"
          className="text-sm font-semibold uppercase tracking-wide text-gray-500"
        >
          <span aria-hidden="true">⚖️ </span>Kaynak karşılaştırması
        </h2>
        <p className="text-sm text-gray-600">
          Bu olayı {columns.length} farklı kaynak haberleştirdi. Her birinin başlığı ve anlatımı yan
          yana:
        </p>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(14rem,1fr))]">
        {columns.map((column) => (
          <li
            key={column.id}
            className="flex flex-col gap-2 rounded-lg bg-gray-50 p-4 ring-1 ring-gray-200"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-black">{column.sourceName}</span>
              {column.id === first && (
                <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-900 ring-1 ring-amber-200">
                  İlk duyuran
                </span>
              )}
            </div>
            {column.publishedAt && (
              <time dateTime={column.publishedAt.toISOString()} className="text-xs text-gray-500">
                {formatDateTime(column.publishedAt)}
              </time>
            )}
            <p className="font-medium text-gray-900">“{column.title}”</p>
            {column.excerpt && <p className="text-sm text-gray-700">{column.excerpt}</p>}
            <div className="mt-auto space-y-1 pt-1 text-sm">
              {column.storySlug && column.storyTitle && (
                <Link
                  href={`/haber/${column.storySlug}`}
                  className="block text-gray-700 hover:underline"
                >
                  BÜLTEN özeti: {column.storyTitle}
                </Link>
              )}
              <a
                href={column.url}
                target="_blank"
                rel="noopener"
                className="block font-medium text-blue-700 hover:underline"
              >
                Kaynakta oku ↗
              </a>
            </div>
          </li>
        ))}
      </ul>
      <SourceCompareAi slug={slug} />
      <p className="text-xs text-gray-500">
        Aynı olayı anlatan haberler başlıklarına göre otomatik eşleştirilir; nadiren ilgisiz bir
        haber de görünebilir. Özgün başlık ve alıntılar kaynağın kendi dilindedir.
      </p>
    </section>
  );
}
