import { desc, isNotNull } from "drizzle-orm";
import { schema, type Database } from "@bulten/database";
import type { Mailer } from "../email/mailer";

const { stories } = schema;

/** Aynı durgunluk için uyarının tekrar gönderilmemesini sağlayan küçük anahtar-değer deposu. */
export interface AlertStore {
  /** Anahtar yoksa yazar ve true döner; varsa false. */
  setOnce(key: string, ttlSeconds: number): Promise<boolean>;
}

export interface FeedHealth {
  lastPublishedAt: Date | null;
  stale: boolean;
  alerted: boolean;
}

/**
 * Sitede son haberin ne zaman yayınlandığına bakar. Bu süre staleMs'i aşarsa
 * yöneticiye bir kez e-posta atar (aynı durgunluk için yeniden atmaz).
 */
export async function checkFeedHealth(
  db: Database,
  options: {
    staleMs: number;
    adminEmail?: string;
    mailer: Mailer | null;
    store: AlertStore;
    siteUrl: string;
    now?: Date;
  },
): Promise<FeedHealth> {
  const now = options.now ?? new Date();
  const [row] = await db
    .select({ publishedAt: stories.publishedAt })
    .from(stories)
    .where(isNotNull(stories.publishedAt))
    .orderBy(desc(stories.publishedAt))
    .limit(1);
  const lastPublishedAt = row?.publishedAt ?? null;
  const stale = !lastPublishedAt || now.getTime() - lastPublishedAt.getTime() > options.staleMs;
  if (!stale || !options.adminEmail || !options.mailer) {
    return { lastPublishedAt, stale, alerted: false };
  }

  const key = `bulten:akis-uyarisi:${lastPublishedAt?.toISOString() ?? "hic"}`;
  if (!(await options.store.setOnce(key, 7 * 86_400))) {
    return { lastPublishedAt, stale, alerted: false };
  }

  const hours = lastPublishedAt
    ? Math.floor((now.getTime() - lastPublishedAt.getTime()) / 3_600_000)
    : null;
  const when = lastPublishedAt
    ? lastPublishedAt.toLocaleString("tr-TR", { timeZone: "Europe/Istanbul" })
    : "hiç";
  const text = [
    `BÜLTEN sitesinde ${hours ?? "uzun"} saattir yeni haber yayınlanmadı.`,
    `Son yayınlanan haber: ${when} (Türkiye saati).`,
    "",
    "Kontrol için: GitHub > Actions > Worker çalışmalarının kayıtlarında [ingest] ve [summarize] satırlarına bakın.",
    `Site: ${options.siteUrl}`,
    "",
    "Akış yeniden başlayıp tekrar durursa yeni bir uyarı gelir.",
  ].join("\n");
  await options.mailer.sendBatch(
    [
      {
        to: options.adminEmail,
        subject: `BÜLTEN uyarısı: ${hours ?? "uzun"} saattir yeni haber yok`,
        text,
        html: `<p>${text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\n/g, "<br>")}</p>`,
        headers: {},
        tags: [{ name: "type", value: "feed-alert" }],
      },
    ],
    key.replace(/[^a-zA-Z0-9-]/g, "-"),
  );
  return { lastPublishedAt, stale, alerted: true };
}
