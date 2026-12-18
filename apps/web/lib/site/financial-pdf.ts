import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import type { Company } from "@bulten/config/companies";
import type { FinancialStatement } from "@bulten/database";
import { brand } from "@bulten/email-templates";
import { fiscalPeriodNote, reportLabel, type CompanyReport } from "./companies";
import { deriveFourthQuarter } from "./fourth-quarter";
import { statementTitleTr } from "./statement-kind";

/**
 * Bir SEC raporundaki (10-Q / 10-K) mali tabloların tamamı, özetlenmeden,
 * PDF olarak. Tablolar SEC'in raporla birlikte yayımladığı tablo
 * sayfalarından gelir; kalemler şirketin kullandığı (İngilizce) adlarla
 * kalır, başlıklar ve tarihler Türkçeleştirilir. Türkçe karakterler için
 * DejaVu Sans gömülür (yalnız kullanılan harfler).
 */

const INK = rgb(0.07, 0.09, 0.15);
const MUTED = rgb(0.42, 0.45, 0.5);
const LINE = rgb(0.86, 0.87, 0.89);
const SHADE = rgb(0.96, 0.97, 0.98);
const ACCENT = rgb(0.15, 0.39, 0.92);

const PORTRAIT: [number, number] = [595.28, 841.89];
const LANDSCAPE: [number, number] = [841.89, 595.28];
const MARGIN = 40;
const FOOTER_SPACE = 46;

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

function longDate(isoDate: string) {
  return new Intl.DateTimeFormat("tr-TR", { dateStyle: "long", timeZone: "UTC" }).format(
    new Date(`${isoDate}T00:00:00Z`),
  );
}

const MONTHS: Record<string, string> = {
  jan: "Oca",
  feb: "Şub",
  mar: "Mar",
  apr: "Nis",
  may: "May",
  jun: "Haz",
  jul: "Tem",
  aug: "Ağu",
  sep: "Eyl",
  oct: "Eki",
  nov: "Kas",
  dec: "Ara",
};

/** "3 Months Ended · Oct. 25, 2026" → "3 aylık · 25 Eki 2026". */
export function columnTr(column: string): string {
  return column
    .replace(/(\d+) Months? Ended/gi, "$1 aylık")
    .replace(
      /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.? (\d{1,2}), (\d{4})/g,
      (_, m: string, d: string, y: string) => `${d} ${MONTHS[m.toLowerCase()]} ${y}`,
    );
}

/** "shares in Millions, $ in Millions" → "hisse adedi milyon, tutarlar milyon $". */
export function unitTr(unit: string): string {
  return unit
    .replace(/\$ in Millions/gi, "tutarlar milyon $")
    .replace(/\$ in Thousands/gi, "tutarlar bin $")
    .replace(/\$ in Billions/gi, "tutarlar milyar $")
    .replace(/shares in Millions/gi, "hisse adedi milyon")
    .replace(/shares in Thousands/gi, "hisse adedi bin");
}

function fit(value: string, font: PDFFont, size: number, maxWidth: number) {
  let s = value;
  while (s.length > 1 && font.widthOfTextAtSize(s, size) > maxWidth) s = s.slice(0, -2) + "…";
  return s;
}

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
  return lines.map((l) => fit(l, font, size, width));
}

function draw(
  page: PDFPage,
  value: string,
  x: number,
  y: number,
  font: PDFFont,
  size: number,
  color = INK,
  align: "left" | "right" = "left",
) {
  const width = font.widthOfTextAtSize(value, size);
  page.drawText(value, { x: align === "right" ? x - width : x, y, size, font, color });
}

class Writer {
  page!: PDFPage;
  y = 0;
  constructor(
    private doc: PDFDocument,
    readonly fonts: Fonts,
  ) {}

  newPage(size: [number, number]) {
    this.page = this.doc.addPage(size);
    this.y = this.page.getHeight() - MARGIN;
    draw(
      this.page,
      brand.name.toLocaleUpperCase("tr-TR"),
      MARGIN,
      this.y,
      this.fonts.bold,
      9,
      ACCENT,
    );
    this.y -= 22;
  }

  get width() {
    return this.page.getWidth() - 2 * MARGIN;
  }

  fits(height: number) {
    return this.y - height >= MARGIN + FOOTER_SPACE;
  }

  line(y: number, thickness = 0.4, color = LINE) {
    this.page.drawLine({
      start: { x: MARGIN, y },
      end: { x: MARGIN + this.width, y },
      thickness,
      color,
    });
  }
}

function drawStatement(w: Writer, statement: FinancialStatement, heading: string) {
  const n = statement.columns.length || Math.max(1, ...statement.rows.map((r) => r.values.length));
  const size: [number, number] = n > 4 ? LANDSCAPE : PORTRAIT;
  const fontSize = n > 7 ? 7 : n > 4 ? 7.5 : 8.5;
  const lineHeight = fontSize + 3;
  const { regular, bold } = w.fonts;

  w.newPage(size);
  const colWidth = Math.min(95, (w.width * (n > 4 ? 0.68 : 0.55)) / n);
  const labelWidth = w.width - colWidth * n - 8;
  const columnRight = (i: number) => MARGIN + labelWidth + 8 + colWidth * (i + 1) - 2;
  const headerLines = statement.columns.map((c) =>
    columnTr(c)
      .split(" · ")
      .flatMap((part) => wrap(part, bold, fontSize - 0.5, colWidth - 6)),
  );
  const headerHeight = Math.max(1, ...headerLines.map((l) => l.length)) * lineHeight + 6;

  const drawTitle = (continued: boolean) => {
    draw(
      w.page,
      `${statementTitleTr(statement.title)}${continued ? " (devam)" : ""}`,
      MARGIN,
      w.y,
      bold,
      14,
    );
    w.y -= 14;
    const sub = [statement.title, unitTr(statement.unit)].filter(Boolean).join(" · ");
    draw(w.page, fit(sub, regular, 8.5, w.width), MARGIN, w.y, regular, 8.5, MUTED);
    w.y -= 16;
    // Sütun başlıkları
    headerLines.forEach((lines, i) => {
      lines.forEach((text, k) => {
        draw(
          w.page,
          text,
          columnRight(i),
          w.y - k * lineHeight,
          bold,
          fontSize - 0.5,
          MUTED,
          "right",
        );
      });
    });
    w.y -= headerHeight;
    w.line(w.y + lineHeight - 2, 0.8);
    w.y -= 4;
  };

  draw(
    w.page,
    heading,
    MARGIN + w.width,
    w.page.getHeight() - MARGIN,
    regular,
    7.5,
    MUTED,
    "right",
  );
  drawTitle(false);

  statement.rows.forEach((row, index) => {
    const font = row.kind === "row" ? regular : bold;
    const labelLines = wrap(row.label, font, fontSize, labelWidth);
    const height = labelLines.length * lineHeight + 3;
    if (!w.fits(height)) {
      w.newPage(size);
      draw(
        w.page,
        heading,
        MARGIN + w.width,
        w.page.getHeight() - MARGIN,
        regular,
        7.5,
        MUTED,
        "right",
      );
      drawTitle(true);
    }
    if (row.kind === "total") w.line(w.y + lineHeight - 1);
    else if (index % 2 === 1 && row.kind === "row") {
      w.page.drawRectangle({
        x: MARGIN,
        y: w.y - (labelLines.length - 1) * lineHeight - 3,
        width: w.width,
        height: labelLines.length * lineHeight + 1,
        color: SHADE,
      });
    }
    labelLines.forEach((text, k) => {
      draw(
        w.page,
        text,
        MARGIN + (row.kind === "row" ? 6 : 0),
        w.y - k * lineHeight,
        font,
        fontSize,
      );
    });
    row.values.forEach((value, i) => {
      if (!value || i >= n) return;
      const isNegative = value.includes("(");
      draw(
        w.page,
        fit(value, font, fontSize, colWidth - 4),
        columnRight(i),
        w.y,
        font,
        fontSize,
        isNegative ? rgb(0.72, 0.11, 0.11) : INK,
        "right",
      );
    });
    w.y -= height;
  });
}

function footer(doc: PDFDocument, fonts: Fonts, source: string) {
  const pages = doc.getPages();
  pages.forEach((page, i) => {
    const width = page.getWidth();
    page.drawLine({
      start: { x: MARGIN, y: MARGIN + 18 },
      end: { x: width - MARGIN, y: MARGIN + 18 },
      thickness: 0.5,
      color: LINE,
    });
    draw(
      page,
      fit(source, fonts.regular, 7, width - 2 * MARGIN - 80),
      MARGIN,
      MARGIN + 6,
      fonts.regular,
      7,
      MUTED,
    );
    draw(
      page,
      `Sayfa ${i + 1} / ${pages.length}`,
      width - MARGIN,
      MARGIN + 6,
      fonts.regular,
      7,
      MUTED,
      "right",
    );
    draw(
      page,
      `${brand.name} tarafından SEC verilerinden otomatik hazırlanmıştır; yatırım tavsiyesi değildir.`,
      MARGIN,
      MARGIN - 4,
      fonts.regular,
      7,
      MUTED,
    );
  });
}

/** Rapordaki bütün mali tablolar; ilk sayfa künye ve içindekiler. */
export async function buildReportPdf(
  company: Company,
  report: CompanyReport,
  pageUrl: string,
  options: {
    /** Yıllık rapordan mali yılın son çeyreğini hesapla; 3. çeyrek raporu yanında verilir. */
    quarter4?: { thirdQuarter: CompanyReport | null };
  } = {},
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const quarter4 = options.quarter4 !== undefined && report.form.startsWith("10-K");
  const label = reportLabel(report, { quarter4 });
  const fiscalNote = fiscalPeriodNote(report, { quarter4 });
  const statements = quarter4
    ? deriveFourthQuarter(report.statements, options.quarter4!.thirdQuarter?.statements ?? null)
    : report.statements;
  doc.setTitle(`${company.name} ${label} mali tablolar`);
  doc.setAuthor(brand.name);
  doc.setLanguage("tr-TR");
  const fonts = await loadFonts(doc);
  const w = new Writer(doc, fonts);
  const { regular, bold } = fonts;

  // Künye
  w.newPage(PORTRAIT);
  w.y -= 10;
  draw(w.page, company.name, MARGIN, w.y, bold, 24);
  w.y -= 26;
  draw(
    w.page,
    `${label[0]!.toLocaleUpperCase("tr-TR")}${label.slice(1)}`,
    MARGIN,
    w.y,
    regular,
    14,
  );
  w.y -= 18;
  draw(
    w.page,
    [
      quarter4 ? "Mali tablolar (yıllık rapordan hesaplanan çeyrek)" : "Mali tablolar (tam metin)",
      fiscalNote,
    ]
      .filter(Boolean)
      .join(" · "),
    MARGIN,
    w.y,
    regular,
    11,
    MUTED,
  );
  w.y -= 26;
  w.line(w.y + 10, 0.8);
  const facts: [string, string][] = [
    [
      "Rapor türü",
      quarter4
        ? `${report.form} (yıllık rapor) + ${options.quarter4!.thirdQuarter?.form ?? "10-Q"} (3. çeyrek)`
        : report.form.startsWith("10-K")
          ? `${report.form} (yıllık rapor)`
          : `${report.form} (çeyreklik rapor)`,
    ],
    ["Dönem sonu", longDate(report.periodEnd)],
    ["SEC'e veriliş", longDate(report.filedAt)],
    ["SEC kayıt no", report.accession],
  ];
  for (const [key, value] of facts) {
    draw(w.page, key, MARGIN, w.y, regular, 9.5, MUTED);
    draw(w.page, value, MARGIN + 110, w.y, regular, 9.5);
    w.y -= 16;
  }
  draw(w.page, "Resmi rapor", MARGIN, w.y, regular, 9.5, MUTED);
  draw(
    w.page,
    fit(report.documentUrl, regular, 8, w.width - 110),
    MARGIN + 110,
    w.y,
    regular,
    8,
    ACCENT,
  );
  w.y -= 30;

  draw(w.page, "İçindekiler", MARGIN, w.y, bold, 11);
  w.y -= 18;
  if (statements.length === 0) {
    draw(
      w.page,
      "Bu raporun tabloları SEC'te makinece okunabilir biçimde bulunamadı.",
      MARGIN,
      w.y,
      regular,
      9.5,
      MUTED,
    );
    w.y -= 16;
  }
  statements.forEach((s, i) => {
    draw(w.page, `${i + 1}. ${statementTitleTr(s.title)}`, MARGIN, w.y, regular, 10);
    draw(w.page, fit(s.title, regular, 8, w.width - 200), MARGIN + 190, w.y, regular, 8, MUTED);
    w.y -= 15;
  });
  w.y -= 14;
  const notes = quarter4
    ? [
        "Şirketler mali yılın son çeyreği için ayrı rapor vermez; bu çeyrek yıllık raporun içindedir. Gelir tablosu, kapsamlı gelir ve nakit akışında çeyreğin rakamı, yıllık rapordaki 12 aylık tutardan 3. çeyrek raporundaki 9 aylık tutar çıkarılarak hesaplanmıştır; iki kaynak sütun da tabloda durur. Bilanço yıl sonu bilançosudur.",
        "Hisse başına kazanç ve hisse adedi çıkarma ile bulunamadığı için boş bırakılmıştır; özkaynak değişim tablosu çeyreğe bölünemediği için alınmamıştır. Kalem adı iki raporda farklı yazılmışsa o satırın çeyrek rakamı boş kalır.",
        options.quarter4!.thirdQuarter
          ? "Parantez içindeki rakamlar eksi değerdir. Kalem adları şirketin kullandığı İngilizce adlarla bırakılmıştır."
          : "Bu yılın 3. çeyrek raporu bulunamadığı için çeyrek rakamları hesaplanamadı; 12 aylık rakamlar gösteriliyor.",
      ]
    : [
        "Tablolar şirketin SEC'e verdiği rapordan, özetlenmeden ve rakamlara dokunulmadan alınmıştır. Kalem adları şirketin kullandığı İngilizce adlarla bırakılmıştır.",
        'Parantez içindeki rakamlar eksi değerdir. Yıllık raporda (10-K) gelir tablosu ve nakit akışı yılın tamamını gösterir; son çeyreğin kendi rakamları tablodaki ayrı "son çeyrek" PDF\'indedir.',
      ];
  for (const note of notes) {
    for (const line of wrap(note, regular, 8.5, w.width)) {
      draw(w.page, line, MARGIN, w.y, regular, 8.5, MUTED);
      w.y -= 12;
    }
    w.y -= 4;
  }

  const heading = `${company.name} · ${label}`;
  for (const statement of statements) drawStatement(w, statement, heading);

  footer(doc, fonts, `Kaynak: ABD SEC EDGAR, ${report.form} (${report.accession}) · ${pageUrl}`);
  return doc.save();
}
