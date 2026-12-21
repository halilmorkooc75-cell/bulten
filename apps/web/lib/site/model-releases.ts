import "server-only";
import { gte, sql } from "drizzle-orm";
import { getCompany } from "@bulten/config/companies";
import { modelHistory, modelKey, modelKeys, type Release } from "@bulten/config/model-history";
import { schema, type Database } from "@bulten/database";

const { officialPosts } = schema;

/** Takvimdeki kısa ad ("Google"); listede yoksa şirket kataloğundaki ad. */
const shortNames = new Map(modelHistory.map((r) => [r[2], r[1]]));

/**
 * Worker'ın resmî duyurulardan bulduğu, elle derlenen listede olmayan çıkışlar.
 * Aynı model iki kez duyurulduysa ilk duyuru gösterilir.
 */
export async function getDetectedReleases(db: Database): Promise<Release[]> {
  const rows = await db
    .select()
    .from(officialPosts)
    .where(gte(sql`cardinality(${officialPosts.models})`, 1))
    .orderBy(officialPosts.publishedOn, officialPosts.createdAt);
  const seen = new Set(modelHistory.flatMap((r) => modelKeys(r[3]).map((key) => `${r[2]}:${key}`)));
  return rows.flatMap((row) => {
    const name = shortNames.get(row.companySlug) ?? getCompany(row.companySlug)?.name;
    if (!name) return [];
    return (row.models ?? []).flatMap((model): Release[] => {
      const key = `${row.companySlug}:${modelKey(model)}`;
      if (seen.has(key)) return [];
      seen.add(key);
      return [[row.publishedOn, name, row.companySlug, model, row.url]];
    });
  });
}
