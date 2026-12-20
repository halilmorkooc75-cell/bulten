import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { brand } from "@bulten/email-templates";
import { formatDateTime } from "@/components/site/format";
import { getDb } from "@/lib/db";
import { listThreads } from "@/lib/site/threads";

export const metadata: Metadata = {
  title: "Hikâyeler",
  description: `Aynı olayın gelişmelerini tek zaman çizelgesinde takip edin. ${brand.name}, birbirini izleyen haberleri hikâyeler altında toplar.`,
  alternates: { canonical: "/hikayeler" },
};

export default async function ThreadsPage() {
  await connection();
  const threads = await listThreads(getDb());
  return (
    <section className="space-y-6">
      <header className="space-y-2" translate="no">
        <h1 className="text-3xl font-bold tracking-tight">
          <span className="copy-tr">Hikâyeler</span>
          <span className="copy-en">Story timelines</span>
        </h1>
        <p className="text-gray-700">
          <span className="copy-tr">
            Aynı olayla ilgili haberler tek hikâye altında toplanır; gelişmeleri sırasıyla, zaman
            çizelgesinde görürsünüz. Eşleştirmeyi yapay zekâ yapar, nadiren hata olabilir.
          </span>
          <span className="copy-en">
            Stories about the same event are grouped together so you can follow each development in
            order on a timeline. Grouping is done by AI and may occasionally be wrong.
          </span>
        </p>
      </header>
      {threads.length === 0 ? (
        <p className="text-gray-600" translate="no">
          <span className="copy-tr">Son 30 günde birden çok gelişmesi olan hikâye henüz yok.</span>
          <span className="copy-en">No multi-part stories in the last 30 days yet.</span>
        </p>
      ) : (
        <ul className="divide-y divide-gray-200">
          {threads.map((thread) => (
            <li key={thread.id} className="space-y-1 py-4">
              <Link
                href={`/hikaye/${thread.slug}`}
                className="text-lg font-bold leading-snug hover:text-blue-700"
              >
                {thread.title}
              </Link>
              <p className="text-sm text-gray-600">
                <span className="font-medium text-blue-700">{thread.count} gelişme</span>
                {" · Son gelişme: "}
                <Link href={`/haber/${thread.latest.slug}`} className="hover:underline">
                  {thread.latest.summary.title}
                </Link>
              </p>
              {thread.latest.publishedAt && (
                <time
                  dateTime={thread.latest.publishedAt.toISOString()}
                  className="block text-xs tabular-nums text-gray-500"
                >
                  {formatDateTime(thread.latest.publishedAt)}
                </time>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
