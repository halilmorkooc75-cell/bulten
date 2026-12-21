import { and, desc, eq, gte, inArray, isNull, sql } from "drizzle-orm";
import { getCompany } from "@bulten/config/companies";
import { modelHistory, modelKeys, modelKey } from "@bulten/config/model-history";
import { schema, type Database } from "@bulten/database";
import type { ReleaseJudge } from "../ai/model-releases";
import { fetchText } from "../sources/http";
import {
  OFFICIAL_LISTINGS,
  extractLinks,
  readPostPage,
  titleFromUrl,
  type OfficialListing,
} from "../sources/official-listings";
import { parseFeed } from "../sources/rss";
import type { FetchLike } from "../sources/types";

const { officialPosts } = schema;

/** Bundan eski yazılar yeni çıkış sayılmaz; geçmiş, elle derlenen listededir. */
const MAX_AGE_MS = 7 * 86_400_000;
/** Tek istekte modele sorulacak en çok yazı. */
const JUDGE_LIMIT = 30;

type NewPost = typeof officialPosts.$inferInsert;

const utcDay = (value: Date) => value.toISOString().slice(0, 10);
const istanbulDay = (value: Date) =>
  value.toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" });

async function readRss(
  listing: OfficialListing,
  fetchFn: FetchLike,
  now: Date,
): Promise<NewPost[]> {
  const xml = await fetchText(fetchFn, listing.url, "application/rss+xml, application/xml, */*");
  const items = parseFeed(xml);
  if (items.length === 0) throw new Error("beslemede yazı bulunamadı");
  return items.flatMap((item) =>
    item.publishedAt && item.publishedAt.getTime() >= now.getTime() - MAX_AGE_MS
      ? [
          {
            url: item.url,
            listing: listing.key,
            companySlug: listing.company,
            title: item.title.slice(0, 300),
            summary:
              item.content
                ?.replace(/<[^>]+>/g, " ")
                .replace(/\s+/g, " ")
                .trim()
                .slice(0, 500) || null,
            publishedOn: utcDay(item.publishedAt),
          },
        ]
      : [],
  );
}

async function readLinks(
  db: Database,
  listing: OfficialListing & { kind: "links" },
  fetchFn: FetchLike,
  now: Date,
): Promise<NewPost[]> {
  const body = await fetchText(fetchFn, listing.url, "text/html, application/xml, */*");
  const urls = extractLinks(body, listing.url, listing.path);
  if (urls.length === 0) throw new Error("sayfada yazı bağlantısı bulunamadı");
  const known = new Set(
    (
      await db
        .select({ url: officialPosts.url })
        .from(officialPosts)
        .where(eq(officialPosts.listing, listing.key))
    ).map((row) => row.url),
  );
  // Liste ilk kez okunuyorsa hangi yazının yeni olduğu bilinemez: hepsi "görüldü" sayılır.
  const firstRun = known.size === 0;
  const posts: NewPost[] = [];
  for (const url of urls.filter((u) => !known.has(u))) {
    const base = {
      url,
      listing: listing.key,
      companySlug: listing.company,
      title: titleFromUrl(url),
      publishedOn: istanbulDay(now),
    };
    if (firstRun) {
      posts.push({ ...base, models: [] });
      continue;
    }
    // Sayfa açılamazsa adresteki ad ve ilk görüldüğü gün yeterli.
    const page = await fetchText(fetchFn, url, "text/html").then(readPostPage, () => null);
    const publishedOn = page?.publishedOn ?? base.publishedOn;
    const old = Date.parse(publishedOn) < now.getTime() - MAX_AGE_MS;
    posts.push({
      ...base,
      title: page?.title?.slice(0, 300) ?? base.title,
      summary: page?.summary,
      publishedOn,
      models: old ? [] : null,
    });
  }
  return posts;
}

export interface ReleaseReport {
  newPosts: number;
  asked: number;
  /** Takvime eklenen modeller. */
  added: string[];
  /** Okunamayan listeler ve nedenleri. */
  failed: string[];
}

/**
 * Resmî duyuru sayfalarındaki yeni yazıları kaydeder ve yeni model çıkışı
 * olanları takvime ekler. Yapay zekâ yanıt vermezse yazı kuyrukta kalır ve
 * sonraki çalışmada yeniden sorulur; çıkış kaybolmaz.
 */
export async function updateModelReleases(
  db: Database,
  options: {
    judge: ReleaseJudge | null;
    fetch?: FetchLike;
    listings?: OfficialListing[];
    now?: Date;
  },
): Promise<ReleaseReport> {
  const now = options.now ?? new Date();
  const fetchFn = options.fetch ?? fetch;
  const report: ReleaseReport = { newPosts: 0, asked: 0, added: [], failed: [] };

  await Promise.all(
    (options.listings ?? OFFICIAL_LISTINGS).map(async (listing) => {
      try {
        const posts =
          listing.kind === "rss"
            ? await readRss(listing, fetchFn, now)
            : await readLinks(db, listing, fetchFn, now);
        if (posts.length === 0) return;
        const inserted = await db
          .insert(officialPosts)
          .values(posts)
          .onConflictDoNothing()
          .returning({ url: officialPosts.url });
        report.newPosts += inserted.length;
      } catch (error) {
        report.failed.push(`${listing.key} (${(error as Error).message})`);
      }
    }),
  );

  if (!options.judge) return report;
  const pending = await db
    .select()
    .from(officialPosts)
    .where(
      and(
        isNull(officialPosts.models),
        // Yapay zekânın hiç yanıtlamadığı yazılar sırayı sonsuza dek tutmasın.
        gte(officialPosts.publishedOn, utcDay(new Date(now.getTime() - 2 * MAX_AGE_MS))),
      ),
    )
    // Eskiden yeniye: iki yazı aynı modeli anlatıyorsa ilk duyuru kazanır.
    .orderBy(officialPosts.publishedOn, officialPosts.createdAt)
    .limit(JUDGE_LIMIT);
  if (pending.length === 0) return report;

  const slugs = [...new Set(pending.map((post) => post.companySlug))];
  const detected = await db
    .select({ companySlug: officialPosts.companySlug, models: officialPosts.models })
    .from(officialPosts)
    .where(
      and(
        inArray(officialPosts.companySlug, slugs),
        gte(sql`cardinality(${officialPosts.models})`, 1),
      ),
    )
    .orderBy(desc(officialPosts.publishedOn));
  const knownModels = [
    ...modelHistory.filter((r) => slugs.includes(r[2])).map((r) => r[3]),
    ...detected.flatMap((row) => row.models ?? []),
  ];
  const seen = new Set(knownModels.flatMap(modelKeys));

  report.asked = pending.length;
  const answers = await options.judge.judge(
    pending.map((post) => ({
      company: getCompany(post.companySlug)?.name ?? post.companySlug,
      title: post.title,
      summary: post.summary,
      url: post.url,
    })),
    knownModels,
  );
  for (const [index, post] of pending.entries()) {
    const answer = answers[index];
    if (!answer) continue;
    const models = answer.filter((model) => {
      const key = modelKey(model);
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    await db.update(officialPosts).set({ models }).where(eq(officialPosts.url, post.url));
    report.added.push(...models);
  }
  return report;
}
