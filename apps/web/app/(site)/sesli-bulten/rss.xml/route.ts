import { brand } from "@bulten/email-templates";
import { getDb } from "@/lib/db";
import { listPodcastEpisodes, podcastAudioPath } from "@/lib/site/podcast";
import { siteUrl } from "@/lib/site/request";

export const dynamic = "force-dynamic";

const escape = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const DESCRIPTION =
  "Yapay zekâ dünyasında son 24 saatin en önemli haberleri, her sabah birkaç dakikalık Türkçe sesli özet olarak. Yapay zekâ tarafından hazırlanıp seslendirilir; yatırım tavsiyesi değildir.";

/** Podcast uygulamaları (Apple Podcasts, Pocket Casts, Spotify vb.) için sesli bülten akışı. */
export async function GET() {
  const episodes = await listPodcastEpisodes(getDb());
  const page = siteUrl("/sesli-bulten");
  const cover = siteUrl("/podcast-kapak.png");
  const items = episodes.map((episode) => {
    const audio = siteUrl(podcastAudioPath(episode.date));
    const link = `${page}#${episode.date}`;
    const summary = episode.stories.map((story, i) => `${i + 1}. ${story.title}`).join("\n");
    return `    <item>
      <title>${escape(episode.title)}</title>
      <link>${escape(link)}</link>
      <guid isPermaLink="false">bulten-sesli-${episode.date}</guid>
      <pubDate>${episode.publishedAt.toUTCString()}</pubDate>
      <description>${escape(summary)}</description>
      <enclosure url="${escape(audio)}" length="${episode.bytes}" type="audio/mpeg"/>
      <itunes:duration>${episode.durationSeconds}</itunes:duration>
      <itunes:episodeType>full</itunes:episodeType>
      <itunes:explicit>false</itunes:explicit>
    </item>`;
  });

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escape(`${brand.name} · Sesli bülten`)}</title>
    <link>${escape(page)}</link>
    <atom:link href="${escape(siteUrl("/sesli-bulten/rss.xml"))}" rel="self" type="application/rss+xml"/>
    <description>${escape(DESCRIPTION)}</description>
    <language>tr</language>
    <image>
      <url>${escape(cover)}</url>
      <title>${escape(`${brand.name} · Sesli bülten`)}</title>
      <link>${escape(page)}</link>
    </image>
    <itunes:image href="${escape(cover)}"/>
    <itunes:author>${escape(brand.name)}</itunes:author>
    <itunes:summary>${escape(DESCRIPTION)}</itunes:summary>
    <itunes:category text="Technology"/>
    <itunes:category text="News">
      <itunes:subcategory text="Tech News"/>
    </itunes:category>
    <itunes:explicit>false</itunes:explicit>
    <itunes:type>episodic</itunes:type>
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
