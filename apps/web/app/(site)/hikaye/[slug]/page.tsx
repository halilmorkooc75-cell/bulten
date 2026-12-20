import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { brand } from "@bulten/email-templates";
import { StoryTimeline, threadSpan } from "@/components/site/story-timeline";
import { getDb } from "@/lib/db";
import { siteUrl } from "@/lib/site/request";
import { getThreadBySlug } from "@/lib/site/threads";

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  await connection();
  const thread = await getThreadBySlug(getDb(), (await params).slug);
  if (!thread) return {};
  const description = `${thread.title}: ${threadSpan(thread.items)}. Gelişmeleri sırasıyla okuyun.`;
  return {
    title: `Hikâye: ${thread.title}`,
    description,
    alternates: { canonical: `/hikaye/${thread.slug}` },
    openGraph: {
      title: thread.title,
      description,
      url: siteUrl(`/hikaye/${thread.slug}`),
      siteName: brand.name,
      locale: "tr_TR",
    },
  };
}

export default async function ThreadPage({ params }: Params) {
  await connection();
  const thread = await getThreadBySlug(getDb(), (await params).slug);
  if (!thread) notFound();
  return (
    <article className="space-y-8">
      <header className="space-y-2">
        <p className="text-sm font-semibold uppercase tracking-wide text-blue-700" translate="no">
          <span className="copy-tr">Hikâye · zaman çizelgesi</span>
          <span className="copy-en">Story · timeline</span>
        </p>
        <h1 className="text-3xl font-bold leading-tight tracking-tight">{thread.title}</h1>
        <p className="text-sm text-gray-600">{threadSpan(thread.items)}</p>
      </header>
      <StoryTimeline items={thread.items} showSummary />
      <p className="text-xs text-gray-500">
        Bu haberleri yapay zekâ aynı olayın gelişmeleri olarak eşleştirdi; nadiren hata olabilir.
      </p>
      <div className="flex flex-wrap gap-4 text-sm text-gray-600">
        <Link href="/hikayeler" className="hover:underline">
          ← Tüm hikâyeler
        </Link>
        <Link href="/" className="hover:underline">
          Tüm haberler
        </Link>
      </div>
    </article>
  );
}
