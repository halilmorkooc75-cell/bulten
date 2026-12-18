import { getCompany } from "@bulten/config/companies";
import { getDb } from "@/lib/db";
import { getCompanyReport, getThirdQuarterReport } from "@/lib/site/companies";
import { buildReportPdf } from "@/lib/site/financial-pdf";
import { siteUrl } from "@/lib/site/request";

/**
 * Bir SEC raporunun tam mali tabloları PDF olarak:
 * /sirketler/nvidia/rapor/0001045810-26-000101
 * Yıllık raporda `?ceyrek=son` mali yılın son çeyreğini hesaplar (yıllık − 9 aylık).
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string; accession: string }> },
) {
  const { slug, accession } = await params;
  const company = getCompany(slug);
  if (!company || !/^\d{10}-\d{2}-\d{6}$/.test(accession)) {
    return new Response("Rapor bulunamadı", { status: 404 });
  }
  const report = await getCompanyReport(getDb(), company.slug, accession);
  if (!report) return new Response("Rapor bulunamadı", { status: 404 });

  const db = getDb();
  const lastQuarter =
    report.form.startsWith("10-K") && new URL(request.url).searchParams.get("ceyrek") === "son";
  const pdf = await buildReportPdf(
    company,
    report,
    siteUrl(`/sirketler/${company.slug}`),
    lastQuarter
      ? { quarter4: { thirdQuarter: await getThirdQuarterReport(db, company.slug, report) } }
      : {},
  );
  const part = lastQuarter
    ? "son-ceyrek"
    : report.form.startsWith("10-K")
      ? "yillik"
      : `c${report.fiscalQuarter}`;
  const filename = `${company.slug}-${report.fiscalYear}-${part}-mali-tablolar.pdf`;
  return new Response(pdf as BodyInit, {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `inline; filename="${filename}"`,
      // Rapor değişmez ama okuyucu düzeltilince tablolar yeniden çekilir;
      // eski PDF'in uzun süre önbellekte kalmaması için 1 saat.
      "cache-control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
