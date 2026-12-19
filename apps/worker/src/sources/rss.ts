import { XMLParser } from "fast-xml-parser";
import { z } from "zod";
import { fetchText } from "./http";
import type { FetchedItem, SourceAdapter } from "./types";

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  textNodeName: "#text",
  isArray: (name) => ["item", "entry", "link", "category", "author"].includes(name),
});

type Node = Record<string, unknown>;

function text(value: unknown): string | undefined {
  if (value == null) return undefined;
  if (typeof value === "string" || typeof value === "number") return String(value).trim();
  if (Array.isArray(value)) return text(value[0]);
  if (typeof value === "object") return text((value as Node)["#text"]);
  return undefined;
}

function date(value: unknown): Date | undefined {
  const raw = text(value);
  if (!raw) return undefined;
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}

/** Atom'da birden çok link olabilir; "alternate" olanı (ya da rel'siz ilkini) seç. */
function atomLink(links: unknown): string | undefined {
  if (!Array.isArray(links)) return text(links);
  const nodes = links as Node[];
  const preferred =
    nodes.find((l) => l["@_rel"] === "alternate" || l["@_rel"] === undefined) ?? nodes[0];
  return preferred ? ((preferred["@_href"] as string | undefined) ?? text(preferred)) : undefined;
}

/** RSS 2.0 ve Atom beslemelerini ortak biçime çevirir. */
export function parseFeed(xml: string): FetchedItem[] {
  const doc = parser.parse(xml) as Node;
  const items: FetchedItem[] = [];

  const channel = (doc.rss as Node | undefined)?.channel as Node | undefined;
  for (const item of (channel?.item as Node[] | undefined) ?? []) {
    const url = text(item.link) ?? text(item.guid);
    const title = text(item.title);
    if (!url || !title) continue;
    items.push({
      externalId: text(item.guid) ?? url,
      url,
      title,
      content: text(item["content:encoded"]) ?? text(item.description),
      author: text(item["dc:creator"]) ?? text(item.author),
      publishedAt: date(item.pubDate) ?? date(item["dc:date"]),
    });
  }

  const feed = doc.feed as Node | undefined;
  for (const entry of (feed?.entry as Node[] | undefined) ?? []) {
    const url = atomLink(entry.link);
    const title = text(entry.title);
    if (!url || !title) continue;
    const author = (entry.author as Node[] | undefined)?.[0];
    items.push({
      externalId: text(entry.id) ?? url,
      url,
      title,
      content: text(entry.content) ?? text(entry.summary),
      author: author ? text(author.name) : undefined,
      publishedAt: date(entry.published) ?? date(entry.updated),
    });
  }

  return items;
}

const configSchema = z.object({
  /**
   * Genel teknoloji/haber beslemeleri için: yalnızca başlığında bu kelimelerden
   * biri geçen kayıtlar alınır. Böylece yapay zekâ dışı haberler özetlenmez ve
   * ücretsiz Gemini kotası boşa harcanmaz. Boşsa beslemenin tamamı alınır.
   */
  keywords: z.array(z.string().min(1)).optional(),
  /**
   * Bundan eski kayıtlar alınmaz. Yeni eklenen bir kaynağın ilk çalışmada
   * haftalık arşivini getirip akışı eski haberlerle doldurmasını önler.
   */
  maxAgeHours: z.number().positive().optional(),
});

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Kelimeleri tam kelime olarak, büyük/küçük harf ayırmadan eşleyen tek bir desen. */
export function keywordMatcher(keywords: string[]): (title: string) => boolean {
  const pattern = new RegExp(
    `(^|[^\\p{L}\\p{N}])(${keywords.map(escapeRegExp).join("|")})(?=$|[^\\p{L}\\p{N}])`,
    "iu",
  );
  return (title) => pattern.test(title);
}

export const rssAdapter: SourceAdapter = async (source, ctx) => {
  const config = configSchema.parse(source.config ?? {});
  const xml = await fetchText(
    ctx.fetch,
    source.url,
    "application/rss+xml, application/atom+xml, application/xml;q=0.9, */*;q=0.8",
  );
  let items = parseFeed(xml);
  if (config.maxAgeHours) {
    const oldest = ctx.now.getTime() - config.maxAgeHours * 3_600_000;
    items = items.filter((item) => !item.publishedAt || item.publishedAt.getTime() >= oldest);
  }
  if (config.keywords?.length) {
    const matches = keywordMatcher(config.keywords);
    items = items.filter((item) => matches(item.title));
  }
  return items;
};
