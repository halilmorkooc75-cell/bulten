import { describe, expect, it } from "vitest";
import { listFilings, parseStatement, statementFiles } from "../src/companies/reports";

const summary = `<?xml version="1.0"?>
<FilingSummary><MyReports>
  <Report instance="a"><HtmlFileName>R1.htm</HtmlFileName><ShortName>Cover</ShortName><MenuCategory>Cover</MenuCategory></Report>
  <Report instance="a"><HtmlFileName>R2.htm</HtmlFileName><ShortName>Statements of Income</ShortName><MenuCategory>Statements</MenuCategory></Report>
  <Report instance="a"><HtmlFileName>R4.htm</HtmlFileName><ShortName>Balance Sheets</ShortName><MenuCategory>Statements</MenuCategory></Report>
  <Report instance="a"><HtmlFileName>R5.htm</HtmlFileName><ShortName>Balance Sheets (Parenthetical)</ShortName><MenuCategory>Statements</MenuCategory></Report>
</MyReports></FilingSummary>`;

const income = `<html><body><table class="report">
<tr><th class="tl" colspan="1" rowspan="2"><div><strong>Statements of Income - USD ($)<br> shares in Millions, $ in Millions</strong></div></th>
<th class="th" colspan="2">3 Months Ended</th><th class="th" colspan="2">9 Months Ended</th></tr>
<tr><th class="th">Oct. 25, 2026</th><th class="th">Oct. 26, 2025</th><th class="th">Oct. 25, 2026</th><th class="th">Oct. 26, 2025</th></tr>
<tr class="re"><td class="pl">Income Statement [Abstract]</td><td class="text">&#160;</td><td class="text">&#160;</td><td class="text">&#160;</td><td class="text">&#160;</td></tr>
<tr class="ro"><td class="pl">Revenue</td><td class="nump">$ 115,844</td><td class="nump">$ 57,006</td><td class="nump">$ 293,681</td><td class="nump">$ 147,811</td></tr>
<tr class="re"><td class="pl"><strong>Operating expenses</strong></td><td class="text">&#160;</td><td class="text">&#160;</td><td class="text">&#160;</td><td class="text">&#160;</td></tr>
<tr class="ro"><td class="pl">Other income (expense)</td><td class="num">(1,497)</td><td class="nump">1,926</td><td class="nump">25,636</td><td class="nump">4,964</td></tr>
<tr class="rou"><td class="pl">Net income</td><td class="nump">$ 65,287 [1]</td><td class="nump">$ 31,910</td><td class="nump">$ 183,297</td><td class="nump">$ 77,107</td></tr>
</table><table><tr><td class="pl">footnote table</td><td>x</td></tr></table></body></html>`;

describe("SEC rapor tabloları", () => {
  it("FilingSummary'den yalnız mali tabloları seçer", () => {
    expect(statementFiles(summary).map((s) => s.file)).toEqual(["R2.htm", "R4.htm"]);
  });

  it("tabloyu başlık, birim, sütun ve satırlarıyla okur", () => {
    const statement = parseStatement(income)!;
    expect(statement.title).toBe("Statements of Income");
    expect(statement.unit).toBe("shares in Millions, $ in Millions");
    expect(statement.columns).toEqual([
      "3 Months Ended · Oct. 25, 2026",
      "3 Months Ended · Oct. 26, 2025",
      "9 Months Ended · Oct. 25, 2026",
      "9 Months Ended · Oct. 26, 2025",
    ]);
    expect(statement.rows).toEqual([
      {
        label: "Revenue",
        values: ["$ 115,844", "$ 57,006", "$ 293,681", "$ 147,811"],
        kind: "row",
      },
      { label: "Operating expenses", values: ["", "", "", ""], kind: "header" },
      {
        label: "Other income (expense)",
        values: ["(1,497)", "1,926", "25,636", "4,964"],
        kind: "row",
      },
      {
        label: "Net income",
        values: ["$ 65,287", "$ 31,910", "$ 183,297", "$ 77,107"],
        kind: "total",
      },
    ]);
  });

  it("dipnot sütunlu tablolarda (IBM) rakamları kaydırmaz", () => {
    const ibm = `<table class="report">
<tr><th class="tl" colspan="2" rowspan="2"><div><strong>CONSOLIDATED INCOME STATEMENT - USD ($)<br> $ in Millions</strong></div></th>
<th class="th" colspan="3">12 Months Ended</th></tr>
<tr><th class="th"><div>Dec. 31, 2025</div></th><th class="th"><div>Dec. 31, 2024</div></th><th class="th"><div>Dec. 31, 2023</div></th></tr>
<tr class="ro"><td class="pl">Revenue</td><td class="th"><sup></sup></td><td class="nump">$ 67,535</td><td class="nump">$ 62,753</td><td class="nump">$ 61,860</td></tr>
</table>`;
    const statement = parseStatement(ibm)!;
    expect(statement.columns).toHaveLength(3);
    expect(statement.rows[0]!.values).toEqual(["$ 67,535", "$ 62,753", "$ 61,860"]);
  });

  it("başlıkta dipnot sütununu kapsayan tarihleri ayıklar (IBM 2023)", () => {
    const html = `<table class="report">
<tr><th class="tl" colspan="1" rowspan="2"><div><strong>CONSOLIDATED INCOME STATEMENT - USD ($)<br> $ in Millions</strong></div></th>
<th class="th" colspan="3">3 Months Ended</th><th class="th" colspan="3">9 Months Ended</th></tr>
<tr><th class="th"><div>Sep. 30, 2023</div></th><th class="th" colspan="2"><div>Sep. 30, 2022</div></th>
<th class="th"><div>Sep. 30, 2023</div></th><th class="th" colspan="2"><div>Sep. 30, 2022</div></th></tr>
<tr class="re"><td class="pl">Revenue</td><td class="nump">$ 14,752</td><td class="nump">$ 14,107</td><td class="fn"></td>
<td class="nump">$ 44,479</td><td class="nump">$ 43,840</td><td class="fn"></td></tr>
</table>`;
    const statement = parseStatement(html)!;
    expect(statement.columns).toEqual([
      "3 Months Ended · Sep. 30, 2023",
      "3 Months Ended · Sep. 30, 2022",
      "9 Months Ended · Sep. 30, 2023",
      "9 Months Ended · Sep. 30, 2022",
    ]);
    expect(statement.rows[0]!.values).toEqual(["$ 14,752", "$ 14,107", "$ 44,479", "$ 43,840"]);
  });

  it("son 20 asıl raporu ve o dönemlerin düzeltmelerini listeler", async () => {
    const forms: string[] = [];
    const dates: string[] = [];
    for (let i = 0; i < 26; i++) {
      const year = 2026 - Math.floor(i / 4);
      const month = 12 - (i % 4) * 3;
      forms.push(i % 4 === 0 ? "10-K" : "10-Q", "4");
      const end = `${year}-${String(month).padStart(2, "0")}-28`;
      dates.push(end, end);
    }
    forms.push("10-Q/A");
    dates.push("2025-09-28");
    forms.push("10-K/A");
    dates.push("2019-12-28");
    const recent = {
      form: forms,
      reportDate: dates,
      accessionNumber: forms.map((_, i) => `0000000001-26-${String(i).padStart(6, "0")}`),
      filingDate: dates.map((d) => d.replace(/-28$/, "-30")),
      primaryDocument: forms.map((_, i) => `doc${i}.htm`),
    };
    const fetchFn = (async () =>
      new Response(JSON.stringify({ filings: { recent } }), { status: 200 })) as typeof fetch;
    const filings = await listFilings(fetchFn, 1);
    expect(filings.filter((f) => !f.form.endsWith("/A"))).toHaveLength(20);
    expect(filings.map((f) => f.form)).toContain("10-Q/A");
    // 5 yıldan eski düzeltme alınmaz.
    expect(filings.map((f) => f.form)).not.toContain("10-K/A");
    expect(filings[0]!.periodEnd).toBe("2026-12-28");
  });
});
