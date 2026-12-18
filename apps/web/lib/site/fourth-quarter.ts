import type { FinancialStatement, StatementRow } from "@bulten/database";
import { statementKind } from "./statement-kind";

/**
 * Şirketler mali yılın son çeyreği için ayrı rapor vermez; o çeyrek yıllık
 * raporun (10-K) içindedir. Çeyreğin kendi rakamları yıllık rapordan ve aynı
 * yılın 3. çeyrek raporundaki 9 aylık toplamlardan hesaplanır:
 *
 *   4. çeyrek = 12 aylık − 9 aylık   (gelir tablosu, kapsamlı gelir, nakit akışı)
 *   4. çeyrek bilançosu = yıl sonu bilançosu
 *
 * Hisse başına kazanç ve hisse adedi çıkarılarak bulunamaz; bu satırlar boş
 * bırakılır. Özkaynak değişim tablosu çeyreğe bölünemediği için alınmaz.
 * Hesabın görülebilmesi için 12 aylık ve 9 aylık sütunlar da tabloda kalır.
 */

export const Q4_COLUMN = "3 aylık (hesaplanan)";

const normalize = (label: string) =>
  label.replace(/[’‘]/g, "'").replace(/:$/, "").replace(/\s+/g, " ").trim().toLowerCase();

/** "$ 35,082" → 35082, "(1,234)" → -1234; sayı değilse null. */
export function parseAmount(value: string | undefined): number | null {
  if (!value) return null;
  const negative = /\(.*\)/.test(value);
  const digits = value.replace(/[^0-9.]/g, "");
  if (!/\d/.test(digits)) return null;
  const n = Number(digits);
  if (!Number.isFinite(n)) return null;
  return negative ? -n : n;
}

/** Kaynakla aynı biçim: binlik virgül, eksi parantezde, "$" öneki korunur. */
export function formatAmount(n: number, like: string) {
  const decimals = like.match(/\.(\d+)/)?.[1]?.length ?? 0;
  const body = Math.abs(n).toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  const dollar = like.includes("$") ? "$ " : "";
  return n < 0 ? `${dollar}(${body})` : `${dollar}${body}`;
}

/** Çıkarma ile anlamı bozulan satırlar: hisse başına kazanç, hisse adedi. */
const NOT_ADDITIVE =
  /per (common )?share|per share|\(in shares\)|\bshares\b|in dollars|weighted[- ]average|earnings per|net income per|\beps\b/i;

const BEGINNING = /beginning of (the )?(period|year)/i;
const ENDING = /end of (the )?(period|year)/i;

/**
 * Gevşek anahtar: şirketler aynı kalemi iki raporda farklı yazabiliyor
 * ("Net income" / "Net Income (Loss)", "Operating income" / "Operating Income
 * (Loss), Total", vergi tutarı notları). Parantez içi, vergi notu ve "total"
 * gibi dolgu sözcükleri atılır.
 */
export function looseKey(label: string) {
  return (
    normalize(label)
      .replace(/,?\s*net of (income )?tax(es)?( benefit)?( \(expense\))?( of)? .*$/, "")
      // "(loss)", "(benefit)" gibi notlar atılır; "(in shares)", "(in dollars per share)" kalır.
      .replace(/\/?\((?![^)]*(share|dollar|usd))[^)]*\)/g, " ")
      .replace(/\b(total|net|, net)\b/g, " ")
      .replace(/[^a-z0-9 ]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
  );
}

function columnIndex(statement: FinancialStatement, months: number) {
  return statement.columns.findIndex((c) => new RegExp(`^${months} Months? Ended`, "i").test(c));
}

/** Aynı adı taşıyan satırları sırasıyla eşleştirmek için: "basic" → ilk, ikinci… */
function rowLookup(rows: StatementRow[], key: (label: string) => string) {
  const map = new Map<string, StatementRow[]>();
  for (const row of rows) {
    if (row.kind === "header") continue;
    const k = key(row.label);
    map.set(k, [...(map.get(k) ?? []), row]);
  }
  return map;
}

function deriveFlowStatement(
  annual: FinancialStatement,
  nineMonths: FinancialStatement | undefined,
): FinancialStatement | null {
  const a = columnIndex(annual, 12);
  if (a < 0) return null;
  const q = nineMonths ? columnIndex(nineMonths, 9) : -1;
  const exact = rowLookup(nineMonths?.rows ?? [], normalize);
  const loose = rowLookup(nineMonths?.rows ?? [], looseKey);
  const used = new Map<string, number>();
  const usedLoose = new Map<string, number>();
  const endingRow = nineMonths?.rows.find((r) => ENDING.test(r.label));

  const rows: StatementRow[] = annual.rows.map((row) => {
    // Önce birebir ad, bulunamazsa gevşek ad; aynı adlı satırlar sırayla eşlenir.
    const key = normalize(row.label);
    const seen = used.get(key) ?? 0;
    used.set(key, seen + 1);
    const lkey = looseKey(row.label);
    const seenLoose = usedLoose.get(lkey) ?? 0;
    usedLoose.set(lkey, seenLoose + 1);
    const match =
      row.kind === "header" ? undefined : (exact.get(key)?.[seen] ?? loose.get(lkey)?.[seenLoose]);
    const yearValue = row.values[a] ?? "";
    // Hisse başına/adet satırlarında yalnız yıllık rakam gösterilir: çıkarma
    // anlamsız, yanlış eşleşme riski de gereksiz.
    const additive = !NOT_ADDITIVE.test(row.label);
    const nineValue = q >= 0 && additive ? (match?.values[q] ?? "") : "";
    let quarterValue = "";
    if (row.kind !== "header" && q >= 0) {
      if (BEGINNING.test(row.label)) {
        // Çeyreğin açılış nakdi = 9. ayın sonundaki nakit.
        quarterValue = endingRow?.values[q] ?? "";
      } else if (ENDING.test(row.label)) {
        quarterValue = yearValue;
      } else if (additive) {
        const y = parseAmount(yearValue);
        const n = parseAmount(nineValue);
        if (y !== null && n !== null) quarterValue = formatAmount(y - n, yearValue);
      }
    }
    return { label: row.label, kind: row.kind, values: [quarterValue, yearValue, nineValue] };
  });
  return {
    title: annual.title,
    unit: annual.unit,
    columns: [
      Q4_COLUMN,
      annual.columns[a] ?? "12 Months Ended",
      q >= 0 ? (nineMonths!.columns[q] ?? "9 Months Ended") : "9 Months Ended",
    ],
    rows,
  };
}

/**
 * Yıllık rapor + aynı mali yılın 3. çeyrek raporundan 4. çeyreğin tabloları.
 * 3. çeyrek raporu yoksa yalnız bilanço ve 12 aylık rakamlar gelir.
 */
export function deriveFourthQuarter(
  annual: FinancialStatement[],
  thirdQuarter: FinancialStatement[] | null,
): FinancialStatement[] {
  const result: FinancialStatement[] = [];
  for (const statement of annual) {
    const kind = statementKind(statement.title);
    if (kind === "equity" || kind === "other") continue;
    if (kind === "balance") {
      result.push({
        ...statement,
        columns: statement.columns.slice(0, 1),
        rows: statement.rows.map((r) => ({ ...r, values: r.values.slice(0, 1) })),
      });
      continue;
    }
    const nine = thirdQuarter?.find((s) => statementKind(s.title) === kind);
    const derived = deriveFlowStatement(statement, nine);
    if (derived) result.push(derived);
  }
  return result;
}
