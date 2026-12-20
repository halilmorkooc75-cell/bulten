import type { MetadataRoute } from "next";
import { COMPANIES } from "@bulten/config/companies";
import { getDb } from "@/lib/db";
import { siteUrl } from "@/lib/site/request";
import { listPublicCategories, listSentIssues, listSitemapStories } from "@/lib/site/stories";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const db = getDb();
  const [stories, categories, issues] = await Promise.all([
    listSitemapStories(db),
    listPublicCategories(db),
    listSentIssues(db),
  ]);
  return [
    { url: siteUrl("/"), changeFrequency: "hourly", priority: 1 },
    { url: siteUrl("/bultenler"), changeFrequency: "weekly" },
    { url: siteUrl("/sesli-bulten"), changeFrequency: "daily" },
    { url: siteUrl("/sirketler"), changeFrequency: "weekly" },
    { url: siteUrl("/hisse-panosu"), changeFrequency: "hourly" },
    { url: siteUrl("/yatirimlar"), changeFrequency: "daily" },
    { url: siteUrl("/ai-endeksi"), changeFrequency: "hourly" },
    { url: siteUrl("/ai-tarihi"), changeFrequency: "yearly" },
    { url: siteUrl("/modeller"), changeFrequency: "weekly" },
    { url: siteUrl("/sozluk"), changeFrequency: "monthly" },
    { url: siteUrl("/en-cok-okunanlar"), changeFrequency: "daily" },
    { url: siteUrl("/hakkinda"), changeFrequency: "yearly" },
    { url: siteUrl("/kvkk"), changeFrequency: "yearly" },
    { url: siteUrl("/uygulama"), changeFrequency: "yearly" },
    ...COMPANIES.map((company) => ({
      url: siteUrl(`/sirketler/${company.slug}`),
      changeFrequency: "weekly" as const,
    })),
    ...categories.map((tag) => ({
      url: siteUrl(`/kategori/${tag.slug}`),
      changeFrequency: "daily" as const,
    })),
    ...issues.map((issue) => ({
      url: siteUrl(`/bultenler/${issue.slug}`),
      lastModified: issue.sentAt ?? undefined,
    })),
    ...stories.map((story) => ({
      url: siteUrl(`/haber/${story.slug}`),
      lastModified: story.updatedAt,
    })),
  ];
}
