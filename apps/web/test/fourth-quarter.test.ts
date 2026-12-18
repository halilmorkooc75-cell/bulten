import { describe, expect, it } from "vitest";
import type { FinancialStatement } from "@bulten/database";
import { deriveFourthQuarter, formatAmount, parseAmount } from "@/lib/site/fourth-quarter";

const income = (columns: string[], rows: [string, string[]][]): FinancialStatement => ({
  title: "Consolidated Statements of Income",
  unit: "$ in Millions",
  columns,
  rows: rows.map(([label, values]) => ({ label, values, kind: "row" })),
});

describe("son çeyreğin yıllık rapordan hesaplanması", () => {
  it("tutarları okur ve aynı biçimde yazar", () => {
    expect(parseAmount("$ 35,082")).toBe(35082);
    expect(parseAmount("(1,234)")).toBe(-1234);
    expect(parseAmount("—")).toBeNull();
    expect(formatAmount(-500, "$ 1,000")).toBe("$ (500)");
    expect(formatAmount(1234.5, "0.89")).toBe("1,234.50");
  });

  it("12 aylıktan 9 aylığı çıkarır, hisse başına kazancı boş bırakır", () => {
    const annual = [
      income(
        ["12 Months Ended · Jan. 25, 2026", "12 Months Ended · Jan. 26, 2025"],
        [
          ["Revenue", ["$ 200,000", "$ 130,000"]],
          ["Net income", ["$ 100,000", "$ 70,000"]],
          ["Basic (in dollars per share)", ["$ 4.10", "$ 2.90"]],
        ],
      ),
      {
        title: "Consolidated Balance Sheets",
        unit: "$ in Millions",
        columns: ["Jan. 25, 2026", "Jan. 26, 2025"],
        rows: [{ label: "Total assets", values: ["$ 500", "$ 400"], kind: "total" }],
      } satisfies FinancialStatement,
      {
        title: "Consolidated Statements of Shareholders' Equity",
        unit: "",
        columns: ["Total"],
        rows: [{ label: "Balance", values: ["1"], kind: "row" }],
      } satisfies FinancialStatement,
    ];
    const q3 = [
      income(
        [
          "3 Months Ended · Oct. 26, 2025",
          "3 Months Ended · Oct. 27, 2024",
          "9 Months Ended · Oct. 26, 2025",
          "9 Months Ended · Oct. 27, 2024",
        ],
        [
          ["Revenue", ["$ 57,000", "", "$ 147,000", ""]],
          ["Net income:", ["$ 31,000", "", "$ 77,000", ""]],
          ["Basic (in dollars per share)", ["$ 1.30", "", "$ 3.10", ""]],
        ],
      ),
    ];
    const [incomeQ4, balance, ...rest] = deriveFourthQuarter(annual, q3);
    expect(rest).toHaveLength(0); // özkaynak tablosu alınmaz
    expect(incomeQ4!.columns[0]).toBe("3 aylık (hesaplanan)");
    expect(incomeQ4!.rows.map((r) => r.values[0])).toEqual(["$ 53,000", "$ 23,000", ""]);
    expect(incomeQ4!.rows[0]!.values.slice(1)).toEqual(["$ 200,000", "$ 147,000"]);
    expect(balance!.columns).toEqual(["Jan. 25, 2026"]);
    expect(balance!.rows[0]!.values).toEqual(["$ 500"]);
  });

  it("3. çeyrek raporu yoksa yalnız 12 aylık rakamı gösterir", () => {
    const [statement] = deriveFourthQuarter(
      [income(["12 Months Ended · Dec. 31, 2025"], [["Revenue", ["$ 10"]]])],
      null,
    );
    expect(statement!.rows[0]!.values).toEqual(["", "$ 10", ""]);
  });
});
