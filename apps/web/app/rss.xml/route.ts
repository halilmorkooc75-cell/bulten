import { brand } from "@bulten/email-templates";
import { getDb } from "@/lib/db";
import { siteUrl } from "@/lib/site/request";
import { listFeed } from "@/lib/site/stories";

export const dynamic = "force-dynamic";

const escape = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Son onaylı haberlerin RSS akışı. */
export async function GET() {
  const { stories } = await listFeed(getDb());
  const items = stories.map((story) => {
    const summary = story.summaries[0]!;
    const link = siteUrl(`/haber/${story.slug}`);
    return `    <item>
      <title>${escape(summary.title)}</title>
      <link>${escape(link)}</link>
      <guid isPermaLink="true">${escape(link)}</guid>
      <pubDate>${story.publishedAt!.toUTCString()}</pubDate>
      <description>${escape(`${summary.whatHappened} ${summary.whyItMatters}`)}</description>
    </item>`;
  });

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${escape(brand.name)}</title>
    <link>${escape(siteUrl("/"))}</link>
    <description>${escape(brand.tagline)}</description>
    <language>tr</language>
${items.join("\n")}
  </channel>
</rss>
`;
  return new Response(xml, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=600",
    },
  });
}
