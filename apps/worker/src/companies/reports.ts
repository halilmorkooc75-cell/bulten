import * as cheerio from "cheerio";
import { XMLParser } from "fast-xml-parser";
import { and, eq, gte, notInArray } from "drizzle-orm";
import { COMPANIES, type Company } from "@bulten/config/companies";
import {
  schema,
  type Database,
  type FinancialStatement,
  type StatementRow,
} from "@bulten/database";
import type { FetchLike } from "../sources/types";
import { fiscalQuarterOf, USER_AGENT } from "./sec";

/**
 * Şirketlerin SEC'e verdiği son 5 yılın çeyreklik (10-Q) ve yıllık (10-K)
 * raporlarındaki mali tabloların tamamı. SEC her raporun tablolarını ayrı
 * sayfalar (R2.htm, R4.htm...) olarak yayımlar; hangisinin mali tablo
 * olduğu raporun FilingSummary.xml dosyasında yazar.
 *
 * Raporlar sonradan değişmez; her biri bir kez çekilir. SEC saniyede 10
 * istekten fazlasını engellediği için bir turda en çok MAX_FILINGS_PER_RUN
 * rapor çekilir, gerisi sonraki turlara kalır.
 */

/** Son 5 yıl: yılda 4 rapor (3 × 10-Q + 10-K). */
export const REPORTS_PER_COMPANY = 20;
export const MAX_FILINGS_PER_RUN = 60;
/**
 * Tablo okuyucusu düzeltildiğinde artırılır: bu tarihten önce çekilmiş
 * raporlar yeniden çekilip yerinde güncellenir (eskisi o ana dek görünür).
 * 2026-12-18: bazı şirketlerin (IBM, Intel, Oracle, Salesforce…) tablolarında
 * rakamlar bir sütun kayıyordu; dipnot sütunu değer sanılıyordu.
 */
export const STATEMENTS_PARSED_SINCE = new Date("2026-12-18T16:30:00Z");
const FORMS = new Set(["10-Q", "10-K", "10-Q/A", "10-K/A"]);

export interface Filing {
  accession: string;
  form: string;
  periodEnd: string;
  filedAt: string;
  primaryDocument: string;
}

type SubmissionColumns = {
  accessionNumber: string[];
  form: string[];
  reportDate: string[];
  filingDate: string[];
  primaryDocument: string[];
};

function rows(columns: SubmissionColumns): Filing[] {
  return columns.form.map((form, i) => ({
    accession: columns.accessionNumber[i]!,
    form,
    periodEnd: columns.reportDate[i]!,
    filedAt: columns.filingDate[i]!,
    primaryDocument: columns.primaryDocument[i]!,
  }));
}

async function getJson<T>(fetchFn: FetchLike, url: string): Promise<T> {
  const response = await fetchFn(url, {
    headers: { "user-agent": USER_AGENT, accept: "application/json" },
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`SEC ${url} → ${response.status}`);
  return (await response.json()) as T;
}

async function getText(fetchFn: FetchLike, url: string): Promise<string | null> {
  const response = await fetchFn(url, {
    headers: { "user-agent": USER_AGENT },
    signal: AbortSignal.timeout(30_000),
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`SEC ${url} → ${response.status}`);
  return response.text();
}

/**
 * Şirketin son REPORTS_PER_COMPANY asıl raporu (10-Q/10-K) ve bu dönemlere
 * verilmiş düzeltmeler (10-Q/A, 10-K/A), yeniden eskiye. Çok sayıda başka
 * form veren şirketlerde son raporlar listesi 5 yılı kapsamayabilir; o zaman
 * eski kayıt dosyalarına da bakılır.
 */
export async function listFilings(fetchFn: FetchLike, cik: number): Promise<Filing[]> {
  const padded = String(cik).padStart(10, "0");
  const submissions = await getJson<{
    filings: { recent: SubmissionColumns; files?: { name: string }[] };
  }>(fetchFn, `https://data.sec.gov/submissions/CIK${padded}.json`);
  let all = rows(submissions.filings.recent).filter((f) => FORMS.has(f.form));
  for (const file of submissions.filings.files ?? []) {
    if (all.filter((f) => !f.form.endsWith("/A")).length >= REPORTS_PER_COMPANY) break;
    const older = await getJson<SubmissionColumns>(
      fetchFn,
      `https://data.sec.gov/submissions/${file.name}`,
    );
    all = all.concat(rows(older).filter((f) => FORMS.has(f.form)));
  }
  all.sort((a, b) => b.periodEnd.localeCompare(a.periodEnd) || b.filedAt.localeCompare(a.filedAt));
  const originals = all.filter((f) => !f.form.endsWith("/A")).slice(0, REPORTS_PER_COMPANY);
  const oldest = originals.at(-1)?.periodEnd ?? "";
  const amendments = all.filter((f) => f.form.endsWith("/A") && f.periodEnd >= oldest);
  return [...originals, ...amendments].sort(
    (a, b) => b.periodEnd.localeCompare(a.periodEnd) || a.filedAt.localeCompare(b.filedAt),
  );
}

function folder(cik: number, accession: string) {
  return `https://www.sec.gov/Archives/edgar/data/${cik}/${accession.replaceAll("-", "")}`;
}

/** FilingSummary.xml'den mali tabloların dosya adları (ayraç/parantez içi notlar hariç). */
export function statementFiles(filingSummaryXml: string): { file: string; name: string }[] {
  const parsed = new XMLParser().parse(filingSummaryXml) as {
    FilingSummary?: { MyReports?: { Report?: unknown } };
  };
  const reports = parsed.FilingSummary?.MyReports?.Report;
  const list = (Array.isArray(reports) ? reports : reports ? [reports] : []) as {
    HtmlFileName?: string;
    ShortName?: string;
    MenuCategory?: string;
  }[];
  return list
    .filter(
      (r) =>
        r.MenuCategory === "Statements" &&
        r.HtmlFileName &&
        !/parenthetical/i.test(r.ShortName ?? ""),
    )
    .map((r) => ({ file: r.HtmlFileName!, name: String(r.ShortName ?? "") }));
}

const clean = (text: string) =>
  text
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** SEC'in R*.htm tablo sayfasını satırlara çevirir. */
export function parseStatement(html: string): FinancialStatement | null {
  const $ = cheerio.load(html);
  const table = $("table.report").first();
  if (table.length === 0) return null;

  const headerRows = table.find("tr").filter((_, tr) => $(tr).find("th").length > 0);
  const titleCell = headerRows.first().find("th").first();
  // "Condensed Consolidated Balance Sheets - USD ($) $ in Millions"
  const titleHtml = titleCell.find("strong").html() ?? titleCell.html() ?? "";
  const [titlePart = "", ...rest] = titleHtml.split(/<br\s*\/?>/i);
  const titleText = clean(cheerio.load(titlePart).text());
  const title = clean(titleText.replace(/\s+-\s+[A-Z]{3}\s*\(.*?\)\s*$/, ""));
  const unit = clean(cheerio.load(rest.join(" ")).text());

  // Çok satırlı başlık: üst satırdaki "3 Months Ended" colspan kadar sütuna yayılır.
  const grid: string[][] = [];
  headerRows.each((rowIndex, tr) => {
    const cells: string[] = [];
    $(tr)
      .find("th")
      .each((i, th) => {
        if (rowIndex === 0 && i === 0) return; // başlık hücresi
        const span = Number($(th).attr("colspan") ?? 1) || 1;
        const text = clean($(th).text());
        for (let k = 0; k < span; k++) cells.push(text);
      });
    grid.push(cells);
  });
  const rawCount = Math.max(0, ...grid.map((r) => r.length));
  const rawColumns = Array.from({ length: rawCount }, (_, i) =>
    grid
      .map((r) => r[i] ?? "")
      .filter(Boolean)
      .join(" · "),
  );
  // Dipnot sütunları (td.fn / td.th) başlıkta bir tarihin colspan'ine dahil
  // olabilir ("Sep. 30, 2022" colspan=2); değer satırındaki yerlerine bakılıp
  // başlıktan da çıkarılır, yoksa sütun adları rakamlarla eşleşmez.
  const dataRows = table
    .find("tr")
    .toArray()
    .filter((tr) => $(tr).find("td.pl").length > 0)
    .map((tr) => $(tr).find("td").not(".pl").toArray());
  const footnoteAt = new Set(
    dataRows
      .filter((cells) => cells.length === rawCount)
      .flatMap((cells) => cells.flatMap((td, i) => ($(td).is(".fn, .th") ? [i] : []))),
  );
  let columns = rawColumns.filter((_, i) => !footnoteAt.has(i));
  // Dipnot hücresi hiçbir satırda yoksa (satırlar başlıktan kısa), colspan'den
  // gelen yan yana aynı adlı sütunlar birleştirilir.
  const valueCount = Math.max(
    0,
    ...dataRows.map((cells) => cells.filter((td) => !$(td).is(".fn, .th")).length),
  );
  if (columns.length > valueCount) {
    // Başlıktaki dipnot işareti sütunları: "3 Months Ended · [1]".
    columns = columns.filter((c) => !/(^| · )\[\d+\]$/.test(c));
  }
  for (let i = columns.length - 1; i > 0 && columns.length > valueCount; i--) {
    if (columns[i] === columns[i - 1]) columns = columns.filter((_, k) => k !== i);
  }
  const columnCount = columns.length;

  const body: StatementRow[] = [];
  table.find("tr").each((_, tr) => {
    const row = $(tr);
    const labelCell = row.find("td.pl").first();
    if (labelCell.length === 0) return;
    const label = clean(labelCell.text());
    if (!label || /\[(Abstract|Line Items|Table|Axis|Domain|Member)\]$/.test(label)) return;
    // Başlık hücresi iki sütun kaplıyorsa her satırda boş bir dipnot hücresi
    // (td.th) olur; değer değildir, alınırsa rakamlar bir sütun kayar.
    const values = row
      .find("td")
      .not(".pl")
      .not(".fn")
      .not(".th")
      .toArray()
      .map((td) => clean($(td).text()).replace(/\s*\[\d+\]$/, ""))
      .slice(0, columnCount || undefined);
    const empty = values.every((v) => v === "");
    const kind: StatementRow["kind"] =
      empty && labelCell.find("strong").length > 0
        ? "header"
        : /\b(reu|rou)\b/.test(row.attr("class") ?? "")
          ? "total"
          : "row";
    if (empty && kind !== "header") return;
    body.push({ label, values, kind });
  });
  if (body.length === 0) return null;
  return { title: title || titleText, unit, columns, rows: body };
}

/** Bir raporun bütün mali tabloları. */
export async function fetchStatements(
  fetchFn: FetchLike,
  cik: number,
  accession: string,
  delayMs: number,
): Promise<FinancialStatement[]> {
  const base = folder(cik, accession);
  const summary = await getText(fetchFn, `${base}/FilingSummary.xml`);
  if (!summary) return [];
  const statements: FinancialStatement[] = [];
  for (const { file } of statementFiles(summary)) {
    if (delayMs > 0) await new Promise((r) => setTimeout(r, delayMs));
    const html = await getText(fetchFn, `${base}/${file}`);
    const statement = html ? parseStatement(html) : null;
    if (statement) statements.push(statement);
  }
  return statements;
}

export type ReportsRefresh = { fetched: number; companies: number; failed: string[] };

/**
 * Eksik raporları çeker, 5 yıldan eski olanları siler. Bir şirketin hatası
 * diğerlerini durdurmaz.
 */
export async function refreshCompanyReports(
  db: Database,
  options: {
    fetch?: FetchLike;
    companies?: Company[];
    delayMs?: number;
    maxFilings?: number;
    now?: Date;
  } = {},
): Promise<ReportsRefresh> {
  const fetchFn = options.fetch ?? fetch;
  const delayMs = options.delayMs ?? 150;
  let budget = options.maxFilings ?? MAX_FILINGS_PER_RUN;
  const now = options.now ?? new Date();
  const { companyReports } = schema;
  const companies = (options.companies ?? COMPANIES).filter(
    (c) => c.secCik && c.status === "public",
  );
  const report: ReportsRefresh = { fetched: 0, companies: 0, failed: [] };

  for (const company of companies) {
    if (budget <= 0) break;
    try {
      const filings = await listFilings(fetchFn, company.secCik!);
      if (filings.length === 0) continue;
      const have = new Set(
        (
          await db
            .select({ accession: companyReports.accession })
            .from(companyReports)
            .where(
              and(
                eq(companyReports.companySlug, company.slug),
                gte(companyReports.fetchedAt, STATEMENTS_PARSED_SINCE),
              ),
            )
        ).map((r) => r.accession),
      );
      const yearEnds = filings
        .filter((f) => f.form.startsWith("10-K"))
        .map((f) => f.periodEnd)
        .sort();
      let touched = false;
      for (const filing of filings) {
        if (have.has(filing.accession) || budget <= 0) continue;
        budget--;
        const statements = await fetchStatements(
          fetchFn,
          company.secCik!,
          filing.accession,
          delayMs,
        );
        const { fiscalYear, fiscalQuarter } = fiscalQuarterOf(filing.periodEnd, yearEnds);
        await db
          .insert(companyReports)
          .values({
            accession: filing.accession,
            companySlug: company.slug,
            form: filing.form,
            periodEnd: filing.periodEnd,
            filedAt: filing.filedAt,
            fiscalYear,
            fiscalQuarter: filing.form.startsWith("10-K") ? 4 : fiscalQuarter,
            documentUrl: `${folder(company.secCik!, filing.accession)}/${filing.primaryDocument}`,
            statements,
            fetchedAt: now,
          })
          .onConflictDoUpdate({
            target: companyReports.accession,
            set: {
              statements,
              fiscalYear,
              fiscalQuarter: filing.form.startsWith("10-K") ? 4 : fiscalQuarter,
              fetchedAt: now,
            },
          });
        report.fetched++;
        touched = true;
      }
      // 5 yıldan eskiye kayan raporlar silinir.
      await db.delete(companyReports).where(
        and(
          eq(companyReports.companySlug, company.slug),
          notInArray(
            companyReports.accession,
            filings.map((f) => f.accession),
          ),
        ),
      );
      if (touched) report.companies++;
    } catch (error) {
      report.failed.push(company.slug);
      console.warn(`[reports] ${company.slug}: ${(error as Error).message}`);
    }
    if (delayMs > 0) await new Promise((r) => setTimeout(r, delayMs));
  }
  return report;
}
