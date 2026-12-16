import { randomBytes } from "node:crypto";
import { and, countDistinct, desc, eq, gt, isNotNull, sql } from "drizzle-orm";
import { schema, type Database } from "@bulten/database";
import type { FetchedItem, Source } from "../sources";
import { canonicalizeUrl, cleanText, slugify } from "./normalize";

const { rawItems, stories } = schema;

/** Başlık benzerliği bu eşiği geçerse iki kayıt aynı hikâye sayılır (pg_trgm, 0-1). */
export const TITLE_SIMILARITY_THRESHOLD = 0.55;
/** Yalnızca bu kadar yeni kayıtlarla gruplanır; eski bir hikâye yeniden açılmaz. */
export const CLUSTER_WINDOW_HOURS = 72;
/**
 * Bundan eski yayın tarihli kayıtlar alınmaz. Bazı beslemeler yıllar öncesine
 * uzanan tüm arşivi döndürüyor; bunlar bülten için haber değil, özetlemek de boşa maliyet.
 */
export const MAX_ITEM_AGE_DAYS = 7;

export interface IngestResult {
  inserted: number;
  updated: number;
  /** Çok eski, geçersiz URL'li, başlıksız ya da değişmeyen tekrar kayıt. */
  ignored: number;
  /** Bu çalıştırmada oluşan, özetlenmeyi bekleyen hikâyeler. */
  newStoryIds: string[];
  /** Yeni kayıt ya da güncel sinyal alan mevcut hikâyeler; puanları yeniden hesaplanmalı. */
  touchedStoryIds: string[];
}

async function findStory(
  db: Database,
  canonicalUrl: string,
  title: string,
  now: Date,
): Promise<string | undefined> {
  // 1) Aynı URL başka bir kaynaktan zaten geldiyse aynı hikâyedir.
  const [sameUrl] = await db
    .select({ storyId: rawItems.storyId })
    .from(rawItems)
    .where(and(eq(rawItems.canonicalUrl, canonicalUrl), isNotNull(rawItems.storyId)))
    .limit(1);
  if (sameUrl?.storyId) return sameUrl.storyId;

  // 2) Son 72 saatte çok benzer başlıklı bir kayıt varsa onun hikâyesine katıl.
  const since = new Date(now.getTime() - CLUSTER_WINDOW_HOURS * 3600 * 1000);
  const similarity = sql<number>`similarity(${rawItems.title}, ${title})`;
  const [similar] = await db
    .select({ storyId: rawItems.storyId, similarity })
    .from(rawItems)
    .where(
      and(
        isNotNull(rawItems.storyId),
        gt(rawItems.fetchedAt, since),
        sql`${rawItems.title} % ${title}`,
      ),
    )
    .orderBy(desc(similarity))
    .limit(1);
  if (similar?.storyId && similar.similarity >= TITLE_SIMILARITY_THRESHOLD) return similar.storyId;

  return undefined;
}

/**
 * Bir kaynaktan gelen kayıtları veritabanına yazar ve hikâyelere bağlar.
 * Aynı kaynaktan aynı URL tekrar gelirse yeni kayıt açılmaz, yalnızca
 * sinyalleri (HN puanı, yıldız artışı) güncellenir.
 */
export async function ingestItems(
  db: Database,
  source: Source,
  items: FetchedItem[],
  now: Date = new Date(),
): Promise<IngestResult> {
  const result: IngestResult = {
    inserted: 0,
    updated: 0,
    ignored: 0,
    newStoryIds: [],
    touchedStoryIds: [],
  };
  const touched = new Set<string>();
  const oldest = now.getTime() - MAX_ITEM_AGE_DAYS * 86_400_000;

  for (const item of items) {
    if (item.publishedAt && item.publishedAt.getTime() < oldest) {
      result.ignored += 1;
      continue;
    }
    let canonicalUrl: string;
    try {
      canonicalUrl = canonicalizeUrl(item.url);
    } catch {
      result.ignored += 1;
      continue;
    }
    const title = cleanText(item.title, 500);
    if (!title) {
      result.ignored += 1;
      continue;
    }

    const [existing] = await db
      .select({ id: rawItems.id, storyId: rawItems.storyId })
      .from(rawItems)
      .where(and(eq(rawItems.sourceId, source.id), eq(rawItems.canonicalUrl, canonicalUrl)))
      .limit(1);

    if (existing) {
      if (item.metrics && Object.keys(item.metrics).length > 0) {
        await db
          .update(rawItems)
          .set({ metrics: sql`${rawItems.metrics} || ${JSON.stringify(item.metrics)}::jsonb` })
          .where(eq(rawItems.id, existing.id));
        if (existing.storyId) touched.add(existing.storyId);
        result.updated += 1;
      } else {
        result.ignored += 1;
      }
      continue;
    }

    let storyId = await findStory(db, canonicalUrl, title, now);
    if (storyId) {
      touched.add(storyId);
    } else {
      const [story] = await db
        .insert(stories)
        .values({
          slug: slugify(title, randomBytes(3).toString("hex")),
          primaryUrl: canonicalUrl,
          firstSeenAt: now,
        })
        .returning({ id: stories.id });
      storyId = story!.id;
      result.newStoryIds.push(storyId);
    }

    await db.insert(rawItems).values({
      sourceId: source.id,
      externalId: item.externalId,
      url: item.url,
      canonicalUrl,
      title,
      content: cleanText(item.content),
      author: cleanText(item.author, 200),
      publishedAt: item.publishedAt,
      fetchedAt: now,
      metrics: item.metrics ?? {},
      raw: item.raw ?? null,
      storyId,
    });
    result.inserted += 1;
  }

  // Kaynak sayısını gerçek veriden yeniden hesapla.
  const affected = [...new Set([...result.newStoryIds, ...touched])];
  for (const storyId of affected) {
    const [row] = await db
      .select({ count: countDistinct(rawItems.sourceId) })
      .from(rawItems)
      .where(eq(rawItems.storyId, storyId));
    await db
      .update(stories)
      .set({ sourceCount: row?.count ?? 1 })
      .where(eq(stories.id, storyId));
  }

  result.touchedStoryIds = [...touched].filter((id) => !result.newStoryIds.includes(id));
  return result;
}
