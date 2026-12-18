import { NextResponse } from "next/server";
import { getCompany } from "@bulten/config/companies";
import { DEFAULT_STOCK_RANGE, getStockChart, isStockRange } from "@/lib/site/stocks";

/** Şirket sayfasındaki hisse grafiğinin veri kaynağı: /api/hisse/nvidia?aralik=1g */
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const company = getCompany((await params).slug);
  if (!company?.ticker || company.status !== "public") {
    return NextResponse.json({ error: "Şirket bulunamadı" }, { status: 404 });
  }
  const requested = new URL(request.url).searchParams.get("aralik");
  const range = isStockRange(requested) ? requested : DEFAULT_STOCK_RANGE;
  const chart = await getStockChart(company.ticker, range);
  if (!chart) return NextResponse.json({ error: "Fiyat alınamadı" }, { status: 502 });
  return NextResponse.json(chart, {
    headers: { "cache-control": "public, max-age=30, s-maxage=60" },
  });
}
