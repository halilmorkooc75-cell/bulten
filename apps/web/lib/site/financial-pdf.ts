import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import type { Company } from "@bulten/config/companies";
import { brand } from "@bulten/email-templates";
import { quarterLabel, quarterShortLabel, type CompanyQuarterRow } from "./companies";

/**
 * Çeyreklik bilanço PDF'leri. SEC raporları HTML olduğu için indirilebilir
 * belgeyi sitede, SEC'ten çekilen rakamlardan biz üretiriz. Türkçe
 * karakterler için DejaVu Sans gömülür (yalnız kullanılan harfler).
 */

type Metric = Exclude<
  keyof CompanyQuarterRow,
  | "companySlug"
  | "periodStart"
  | "periodEnd"
  | "fiscalYear"
  | "fiscalQuarter"
  | "currency"
  | "derived"
  | "form"
  | "filedAt"
  | "sourceUrl"
  | "fetchedAt"
>;

const METRICS: { key: Metric; label: string }[] = [
  { key: "revenue", label: "Gelir" },
  { key: "operatingIncome", label: "Faaliyet kârı" },
  { key: "netIncome", label: "Net kâr" },
  { key: "totalAssets", label: "Toplam varlıklar" },
  { key: "totalLiabilities", label: "Toplam yükümlülükler" },
  { key: "equity", label: "Özkaynaklar" },
  { key: "cash", label: "Nakit ve benzerleri" },
  { key: "epsDiluted", label: "Hisse başı kâr (seyreltilmiş)" },
];

const INK = rgb(0.07, 0.09, 0.15);
const MUTED = rgb(0.42, 0.45, 0.5);
const LINE = rgb(0.86, 0.87, 0.89);
const NEGATIVE = rgb(0.72, 0.11, 0.11);
const ACCENT = rgb(0.15, 0.39, 0.92);

const millions = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 0 });
const decimals = new Intl.NumberFormat("tr-TR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const percent = new Intl.NumberFormat("tr-TR", {
  style: "percent",
  maximumFractionDigits: 1,
  signDisplay: "exceptZero",
});

/** Tutarlar milyon birim olarak yazılır; hisse başı kâr kuruşuyla. */
function cell(metric: Metric, value: number | null) {
  if (value === null) return "—";
  return metric === "epsDiluted" ? decimals.format(value) : millions.format(value / 1e6);
}

function longDate(isoDate: string) {
  return new Intl.DateTimeFormat("tr-TR", { dateStyle: "long", timeZone: "UTC" }).format(
    new Date(`${isoDate}T00:00:00Z`),
  );
}

type Fonts = { regular: PDFFont; bold: PDFFont };

async function loadFonts(doc: PDFDocument): Promise<Fonts> {
  doc.registerFontkit(fontkit);
  const dir = path.join(process.cwd(), "assets", "fonts");
  const [regular, bold] = await Promise.all([
    readFile(path.join(dir, "DejaVuSans.ttf")),
    readFile(path.join(dir, "DejaVuSans-Bold.ttf")),
  ]);
  return {
    regular: await doc.embedFont(regular, { subset: true }),
    bold: await doc.embedFont(bold, { subset: true }),
  };
}

function text(
  page: PDFPage,
  value: string,
  x: number,
  y: number,
  font: PDFFont,
  size: number,
  options: { color?: ReturnType<typeof rgb>; align?: "left" | "right"; maxWidth?: number } = {},
) {
  let s = value;
  if (options.maxWidth) {
    while (s.length > 1 && font.widthOfTextAtSize(s, size) > options.maxWidth) {
      s = s.slice(0, -2) + "…";
    }
  }
  const width = font.widthOfTextAtSize(s, size);
  page.drawText(s, {
    x: options.align === "right" ? x - width : x,
    y,
    size,
    font,
    color: options.color ?? INK,
  });
}

/** Uzun metni verilen genişlikte satırlara böler. */
function wrap(value: string, font: PDFFont, size: number, width: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of value.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(next, size) > width && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function header(page: PDFPage, fonts: Fonts, title: string, subtitle: string, margin: number) {
  const { width, height } = page.getSize();
  let y = height - margin;
  text(page, brand.name.toLocaleUpperCase("tr-TR"), margin, y, fonts.bold, 10, { color: ACCENT });
  text(page, "Yapay zekâ şirketleri · çeyreklik bilanço", width - margin, y, fonts.regular, 8, {
    color: MUTED,
    align: "right",
  });
  y -= 30;
  text(page, title, margin, y, fonts.bold, 18, { maxWidth: width - 2 * margin });
  y -= 18;
  text(page, subtitle, margin, y, fonts.regular, 9.5, { color: MUTED });
  y -= 14;
  page.drawLine({
    start: { x: margin, y },
    end: { x: width - margin, y },
    thickness: 0.8,
    color: LINE,
  });
  return y - 22;
}

function footer(page: PDFPage, fonts: Fonts, notes: string[], margin: number, siteUrl: string) {
  const { width } = page.getSize();
  const lines = notes.flatMap((note) => wrap(note, fonts.regular, 7.5, width - 2 * margin));
  let y = margin + 12 + lines.length * 10;
  page.drawLine({
    start: { x: margin, y: y + 6 },
    end: { x: width - margin, y: y + 6 },
    thickness: 0.5,
    color: LINE,
  });
  for (const line of lines) {
    y -= 10;
    text(page, line, margin, y, fonts.regular, 7.5, { color: MUTED });
  }
  text(page, siteUrl, margin, margin - 4, fonts.regular, 7.5, { color: ACCENT });
  const generated = new Intl.DateTimeFormat("tr-TR", {
    dateStyle: "long",
    timeZone: "Europe/Istanbul",
  }).format(new Date());
  text(page, `Oluşturulma: ${generated}`, width - margin, margin - 4, fonts.regular, 7.5, {
    color: MUTED,
    align: "right",
  });
}

function commonNotes(rows: CompanyQuarterRow[]) {
  const notes = [
    "Kaynak: ABD Menkul Kıymetler ve Borsa Komisyonu (SEC) EDGAR, şirketin 10-Q (çeyreklik) ve 10-K (yıllık) raporlarındaki XBRL verileri. Gelir, kâr ve hisse başı kâr çeyrek boyunca; varlık, yükümlülük, özkaynak ve nakit çeyrek sonundaki değerlerdir.",
  ];
  if (rows.some((r) => r.derived)) {
    notes.push(
      "4. çeyrek rakamları şirketler tarafından ayrıca raporlanmaz; yıllık rakamdan ilk üç çeyrek çıkarılarak hesaplanmıştır. Hisse başı kâr bu yolla hesaplanamadığı için boş bırakılmıştır.",
    );
  }
  notes.push(
    `Bu belge ${brand.name} tarafından resmi verilerden otomatik olarak hazırlanmıştır; şirketin resmi raporu değildir ve yatırım tavsiyesi niteliği taşımaz.`,
  );
  return notes;
}

/** Tüm çeyrekler tek sayfada (yatay A4): satırlar kalemler, sütunlar çeyrekler. */
export async function buildQuartersPdf(
  company: Company,
  rows: CompanyQuarterRow[],
  pageUrl: string,
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`${company.name} çeyreklik bilanço`);
  doc.setAuthor(brand.name);
  doc.setLanguage("tr-TR");
  const fonts = await loadFonts(doc);
  const page = doc.addPage([841.89, 595.28]);
  const margin = 36;
  const ordered = [...rows].reverse();
  const currency = rows[0]!.currency;
  let y = header(
    page,
    fonts,
    `${company.name}: çeyreklik bilanço özeti`,
    `Son ${rows.length} çeyrek · ${quarterLabel(ordered[0]!)} – ${quarterLabel(rows[0]!)} · tutarlar milyon ${currency}`,
    margin,
  );

  const { width } = page.getSize();
  const labelWidth = 150;
  const colWidth = (width - 2 * margin - labelWidth) / ordered.length;
  const size = ordered.length > 8 ? 7.5 : 8.5;

  text(page, "Kalem", margin, y, fonts.bold, size, { color: MUTED });
  ordered.forEach((row, i) => {
    const right = margin + labelWidth + colWidth * (i + 1) - 4;
    text(page, quarterShortLabel(row), right, y, fonts.bold, size, {
      color: MUTED,
      align: "right",
    });
    text(page, row.periodEnd.slice(0, 7), right, y - 10, fonts.regular, size - 1, {
      color: MUTED,
      align: "right",
    });
  });
  y -= 26;
  for (const metric of METRICS) {
    page.drawLine({
      start: { x: margin, y: y + 12 },
      end: { x: width - margin, y: y + 12 },
      thickness: 0.4,
      color: LINE,
    });
    y -= 6;
    const label = metric.key === "epsDiluted" ? `${metric.label}, ${currency}` : metric.label;
    text(page, label, margin, y, fonts.regular, size, { maxWidth: labelWidth - 8 });
    ordered.forEach((row, i) => {
      const value = row[metric.key];
      text(
        page,
        cell(metric.key, value),
        margin + labelWidth + colWidth * (i + 1) - 4,
        y,
        fonts.regular,
        size,
        {
          align: "right",
          color: value !== null && value < 0 ? NEGATIVE : INK,
        },
      );
    });
    y -= 18;
  }

  footer(page, fonts, commonNotes(rows), margin, pageUrl);
  return doc.save();
}

/** Tek çeyrek (dikey A4): geçen yılın aynı çeyreğiyle karşılaştırmalı. */
export async function buildQuarterPdf(
  company: Company,
  row: CompanyQuarterRow,
  previousYear: CompanyQuarterRow | undefined,
  pageUrl: string,
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`${company.name} ${quarterLabel(row)} bilançosu`);
  doc.setAuthor(brand.name);
  doc.setLanguage("tr-TR");
  const fonts = await loadFonts(doc);
  const page = doc.addPage([595.28, 841.89]);
  const margin = 48;
  const { width } = page.getSize();
  let y = header(
    page,
    fonts,
    `${company.name}: ${quarterLabel(row)}`,
    `Dönem: ${longDate(row.periodStart)} – ${longDate(row.periodEnd)} · tutarlar milyon ${row.currency}`,
    margin,
  );

  const cols = [width - margin - 190, width - margin - 95, width - margin];
  text(page, "Kalem", margin, y, fonts.bold, 9, { color: MUTED });
  text(page, quarterShortLabel(row), cols[0]!, y, fonts.bold, 9, { color: MUTED, align: "right" });
  text(
    page,
    previousYear ? quarterShortLabel(previousYear) : "Geçen yıl",
    cols[1]!,
    y,
    fonts.bold,
    9,
    {
      color: MUTED,
      align: "right",
    },
  );
  text(page, "Yıllık değişim", cols[2]!, y, fonts.bold, 9, { color: MUTED, align: "right" });
  y -= 8;
  for (const metric of METRICS) {
    page.drawLine({
      start: { x: margin, y },
      end: { x: width - margin, y },
      thickness: 0.4,
      color: LINE,
    });
    y -= 18;
    const value = row[metric.key];
    const before = previousYear?.[metric.key] ?? null;
    const label = metric.key === "epsDiluted" ? `${metric.label}, ${row.currency}` : metric.label;
    text(page, label, margin, y, fonts.regular, 10);
    text(page, cell(metric.key, value), cols[0]!, y, fonts.bold, 10, {
      align: "right",
      color: value !== null && value < 0 ? NEGATIVE : INK,
    });
    text(page, cell(metric.key, before), cols[1]!, y, fonts.regular, 10, {
      align: "right",
      color: MUTED,
    });
    const change =
      value !== null && before !== null && before > 0 ? (value - before) / before : null;
    text(page, change === null ? "—" : percent.format(change), cols[2]!, y, fonts.regular, 10, {
      align: "right",
      color: change !== null && change < 0 ? NEGATIVE : INK,
    });
    y -= 8;
  }
  page.drawLine({
    start: { x: margin, y },
    end: { x: width - margin, y },
    thickness: 0.4,
    color: LINE,
  });

  y -= 28;
  const facts = [
    [
      "Rapor",
      row.derived ? `${row.form ?? "10-K"} (yıllık rapordan hesaplandı)` : (row.form ?? "10-Q"),
    ],
    ["Rapor tarihi", row.filedAt ? longDate(row.filedAt) : "—"],
    ["Resmi rapor", row.sourceUrl ?? "—"],
  ];
  for (const [label, value] of facts) {
    text(page, label!, margin, y, fonts.regular, 9, { color: MUTED });
    text(page, value!, margin + 90, y, fonts.regular, 9, {
      color: label === "Resmi rapor" && row.sourceUrl ? ACCENT : INK,
      maxWidth: width - 2 * margin - 90,
    });
    y -= 15;
  }

  footer(page, fonts, commonNotes([row]), margin, pageUrl);
  return doc.save();
}
