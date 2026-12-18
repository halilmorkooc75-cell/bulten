import { getCompany } from "@bulten/config/companies";
import { getDb } from "@/lib/db";
import { getCompanyReport } from "@/lib/site/companies";
import { buildReportPdf } from "@/lib/site/financial-pdf";
import { siteUrl } from "@/lib/site/request";

/**
 * Bir SEC raporunun tam mali tabloları PDF olarak:
 * /sirketler/nvidia/rapor/0001045810-26-000101
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string; accession: string }> },
) {
  const { slug, accession } = await params;
  const company = getCompany(slug);
  if (!company || !/^\d{10}-\d{2}-\d{6}$/.test(accession)) {
    return new Response("Rapor bulunamadı", { status: 404 });
  }
  const report = await getCompanyReport(getDb(), company.slug, accession);
  if (!report) return new Response("Rapor bulunamadı", { status: 404 });

  const pdf = await buildReportPdf(company, report, siteUrl(`/sirketler/${company.slug}`));
  const part = report.form.startsWith("10-K") ? "yillik" : `c${report.fiscalQuarter}`;
  const filename = `${company.slug}-${report.fiscalYear}-${part}-mali-tablolar.pdf`;
  return new Response(pdf as BodyInit, {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `inline; filename="${filename}"`,
      // Raporlar değişmez.
      "cache-control": "public, max-age=86400, s-maxage=604800",
    },
  });
}
