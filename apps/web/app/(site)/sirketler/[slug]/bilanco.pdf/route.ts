import { getCompany } from "@bulten/config/companies";
import { getDb } from "@/lib/db";
import { getCompanyQuarters } from "@/lib/site/companies";
import { buildQuarterPdf, buildQuartersPdf } from "@/lib/site/financial-pdf";
import { siteUrl } from "@/lib/site/request";

/**
 * Çeyreklik bilanço PDF'i: /sirketler/nvidia/bilanco.pdf tüm çeyrekleri,
 * ?donem=2026-10-25 yalnız o çeyreği (geçen yılla karşılaştırmalı) verir.
 */
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const company = getCompany((await params).slug);
  if (!company) return new Response("Şirket bulunamadı", { status: 404 });
  const rows = await getCompanyQuarters(getDb(), company.slug);
  if (rows.length === 0) return new Response("Çeyreklik bilanço yok", { status: 404 });

  const pageUrl = siteUrl(`/sirketler/${company.slug}`);
  const period = new URL(request.url).searchParams.get("donem");
  let pdf: Uint8Array;
  let filename: string;
  if (period) {
    const row = rows.find((r) => r.periodEnd === period);
    if (!row) return new Response("Çeyrek bulunamadı", { status: 404 });
    const previousYear = rows.find(
      (r) => r.fiscalYear === row.fiscalYear - 1 && r.fiscalQuarter === row.fiscalQuarter,
    );
    pdf = await buildQuarterPdf(company, row, previousYear, pageUrl);
    filename = `${company.slug}-${row.fiscalYear}-c${row.fiscalQuarter}-bilanco.pdf`;
  } else {
    pdf = await buildQuartersPdf(company, rows, pageUrl);
    filename = `${company.slug}-ceyreklik-bilanco.pdf`;
  }
  return new Response(pdf as BodyInit, {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `inline; filename="${filename}"`,
      "cache-control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
