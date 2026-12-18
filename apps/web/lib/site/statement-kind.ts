export type StatementKind =
  "income" | "comprehensive" | "balance" | "equity" | "cashflow" | "other";

/** SEC'teki tablo adından türü: "Condensed Consolidated Balance Sheets" → balance. */
export function statementKind(title: string): StatementKind {
  const t = title.toLowerCase();
  if (t.includes("comprehensive income")) return "comprehensive";
  if (t.includes("cash flow")) return "cashflow";
  if (t.includes("balance sheet") || t.includes("financial position")) return "balance";
  if (/equity|stockholders|shareholders/.test(t)) return "equity";
  if (/income|operations|earnings/.test(t)) return "income";
  return "other";
}

const KIND_TR: Record<Exclude<StatementKind, "other">, string> = {
  income: "Gelir tablosu",
  comprehensive: "Kapsamlı gelir tablosu",
  balance: "Bilanço",
  equity: "Özkaynak değişim tablosu",
  cashflow: "Nakit akış tablosu",
};

/** Tablo adının Türkçesi; bilinmiyorsa raporda geçen ad. */
export function statementTitleTr(title: string): string {
  const kind = statementKind(title);
  return kind === "other" ? title : KIND_TR[kind];
}
