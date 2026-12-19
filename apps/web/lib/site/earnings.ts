import { COMPANIES, type Company } from "@bulten/config/companies";

/**
 * Takvimdeki şirket bilanço (kazanç) açıklama tarihleri.
 *
 * - "reported": geçmiş açıklamalar. ABD'li şirketler sonuçlarını açıkladıkları
 *   gün SEC'e 8-K verir ve formda "Item 2.02 Results of Operations" işaretlenir.
 *   Tarih SEC'in ücretsiz submissions API'sinden gelir; bağlantı SEC'teki forma gider.
 * - "confirmed": şirketin kendi yatırımcı sayfasında duyurduğu gelecek tarih
 *   (aşağıdaki liste elle tutulur, her kayıt resmî kaynağa bağlanır).
 * - "estimated": resmî tarih yoksa, geçen yılın aynı çeyreğindeki açıklamanın
 *   52 hafta sonrası (aynı haftanın günü). Sayfada açıkça "tahmini" yazılır.
 *
 * TSMC, ASML ve Baidu ABD dışı şirket olduğu için 8-K vermez; onlar için yalnız
 * resmî duyurulan tarihler gösterilir.
 */
export type EarningsKind = "reported" | "confirmed" | "estimated";

export type EarningsEvent = {
  date: string;
  /** Takvimde görünen ad; model takvimiyle aynı ("Alphabet (Google)" → "Google"). */
  name: string;
  slug: string;
  kind: EarningsKind;
  url: string;
};

/** Resmî olarak duyurulmuş gelecek açıklama günleri: [tarih, slug, kaynak]. */
export const CONFIRMED_EARNINGS: readonly (readonly [string, string, string])[] = [
  // ASML finansal takvimi (investor.asml.com → Euroland), 2026-12-19'da kontrol edildi.
  [
    "2027-01-27",
    "asml",
    "https://tools.eurolandir.com/tools/fincalendar2/?companycode=nl-asml&lang=en-GB",
  ],
];

/** Geçmiş açıklamalar kaç yıl geriye gösterilir. */
export const EARNINGS_YEARS = 3;
/** Tahmin en çok bu kadar gün ileriye yapılır. */
const ESTIMATE_HORIZON_DAYS = 120;
/** Bu aralıktaki birden çok 8-K tek açıklama sayılır (sonuncusu kalır). */
const CLUSTER_DAYS = 40;

export const calendarName = (company: Pick<Company, "slug" | "name">) =>
  company.slug === "alphabet" ? "Google" : company.name;

const DAY = 86_400_000;
const toTime = (date: string) => Date.parse(date + "T00:00:00Z");
const toDate = (time: number) => new Date(time).toISOString().slice(0, 10);

type SubmissionColumns = {
  accessionNumber: string[];
  form: string[];
  filingDate: string[];
  items?: string[];
};

/**
 * SEC submissions verisinden sonuç açıklaması 8-K'larının tarihleri, yeniden
 * eskiye. Aynı çeyrekte birden çok 2.02 verilirse (ör. Tesla'nın teslimat
 * raporu birkaç hafta önce gelir) asıl açıklama olan en son gün kalır.
 */
export function resultsFilings(
  recent: SubmissionColumns,
  since: string,
): { date: string; accession: string }[] {
  const all = recent.form
    .map((form, i) => ({
      form,
      date: recent.filingDate[i]!,
      accession: recent.accessionNumber[i]!,
      items: (recent.items?.[i] ?? "").split(",").map((s) => s.trim()),
    }))
    .filter((f) => (f.form === "8-K" || f.form === "8-K/A") && f.items.includes("2.02"))
    .filter((f) => f.date >= since)
    .sort((a, b) => b.date.localeCompare(a.date));
  const kept: { date: string; accession: string }[] = [];
  for (const f of all) {
    const last = kept.at(-1);
    if (last && toTime(last.date) - toTime(f.date) < CLUSTER_DAYS * DAY) continue;
    kept.push({ date: f.date, accession: f.accession });
  }
  return kept;
}

export function filingUrl(cik: number, accession: string) {
  return `https://www.sec.gov/Archives/edgar/data/${cik}/${accession.replaceAll("-", "")}/${accession}-index.htm`;
}

/**
 * Resmî tarihi olmayan şirketler için sıradaki açıklamanın tahmini: geçen yıl
 * bugünden sonraki ilk açıklamanın 364 gün sonrası (aynı haftanın günü).
 */
export function estimateNext(reported: string[], today: string): string | null {
  const now = toTime(today);
  const candidates = reported
    .map((d) => toTime(d) + 364 * DAY)
    .filter((t) => t > now && t - now <= ESTIMATE_HORIZON_DAYS * DAY)
    .sort((a, b) => a - b);
  return candidates.length ? toDate(candidates[0]!) : null;
}

/** Tüm olayları birleştirir: resmî tarih varsa o çeyrek için tahmin gösterilmez. */
export function buildEarnings(
  reported: Map<string, { date: string; url: string }[]>,
  today: string,
  confirmed: readonly (readonly [string, string, string])[] = CONFIRMED_EARNINGS,
): EarningsEvent[] {
  const events: EarningsEvent[] = [];
  for (const company of COMPANIES.filter((c) => c.status === "public")) {
    const name = calendarName(company);
    const past = reported.get(company.slug) ?? [];
    for (const r of past) events.push({ ...r, name, slug: company.slug, kind: "reported" });
    const official = confirmed.filter(([d, slug]) => slug === company.slug && d >= today);
    for (const [date, , url] of official) {
      events.push({ date, name, slug: company.slug, kind: "confirmed", url });
    }
    const guess = estimateNext(
      past.map((r) => r.date),
      today,
    );
    const covered = official.some(([d]) => Math.abs(toTime(d) - toTime(guess ?? d)) < 45 * DAY);
    if (guess && !covered) {
      events.push({
        date: guess,
        name,
        slug: company.slug,
        kind: "estimated",
        url: "/sirketler/" + company.slug,
      });
    }
  }
  return events.sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));
}

const USER_AGENT = process.env.SEC_USER_AGENT || "BultenBot/0.1 (yapay zeka haber sitesi)";

/** SEC'ten geçmiş açıklamaları çeker (6 saatte bir yenilenir); hata olursa o şirket boş kalır. */
export async function getEarnings(today: string): Promise<EarningsEvent[]> {
  const since = toDate(toTime(today) - EARNINGS_YEARS * 365 * DAY);
  const reported = new Map<string, { date: string; url: string }[]>();
  const withCik = COMPANIES.filter((c) => c.status === "public" && c.secCik);
  await Promise.all(
    withCik.map(async (company) => {
      const cik = company.secCik!;
      try {
        const response = await fetch(
          `https://data.sec.gov/submissions/CIK${String(cik).padStart(10, "0")}.json`,
          {
            headers: { "user-agent": USER_AGENT, accept: "application/json" },
            signal: AbortSignal.timeout(15_000),
            next: { revalidate: 21_600 },
          },
        );
        if (!response.ok) return;
        const data = (await response.json()) as { filings: { recent: SubmissionColumns } };
        reported.set(
          company.slug,
          resultsFilings(data.filings.recent, since).map((f) => ({
            date: f.date,
            url: filingUrl(cik, f.accession),
          })),
        );
      } catch {
        // SEC'e ulaşılamazsa o şirketin geçmiş tarihleri bu sefer görünmez.
      }
    }),
  );
  return buildEarnings(reported, today);
}
