import "server-only";
import { asc } from "drizzle-orm";
import { getCompany } from "@bulten/config/companies";
import {
  MODEL_RELEASES,
  mergeModelReleases,
  type ModelRelease,
} from "@bulten/config/model-releases";
import { schema, type Database } from "@bulten/database";

export type CalendarEntry = ModelRelease & {
  companyName: string;
  /** Şirketin vurgu rengi (companies.ts). */
  color: string;
  /** Worker'ın haberden otomatik eklediği kayıt. */
  auto?: boolean;
};

/**
 * Editör listesi + worker'ın haberlerden bulduğu çıkışlar. Veritabanına
 * ulaşılamazsa takvim yalnızca editör listesiyle açılır.
 */
export async function getCalendarEntries(getDb: () => Database): Promise<CalendarEntry[]> {
  let detected: (ModelRelease & { auto: true })[] = [];
  try {
    const rows = await getDb()
      .select()
      .from(schema.modelReleases)
      .orderBy(asc(schema.modelReleases.releaseDate));
    detected = rows.map((r) => ({
      company: r.companySlug,
      model: r.model,
      status: r.status === "released" ? "released" : "announced",
      date: r.releaseDate,
      expected: r.expected ? { tr: r.expected, en: r.expected } : undefined,
      url: r.sourceUrl,
      auto: true,
    }));
  } catch (error) {
    console.warn(`[takvim] otomatik kayıtlar okunamadı: ${(error as Error).message}`);
  }
  return mergeModelReleases(MODEL_RELEASES, detected).flatMap((r) => {
    const company = getCompany(r.company);
    return company ? [{ ...r, companyName: company.name, color: company.color }] : [];
  });
}
