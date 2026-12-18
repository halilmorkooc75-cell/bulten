import { NextResponse } from "next/server";
import { getCompany } from "@bulten/config/companies";
import { askAboutCompany } from "@/lib/site/ask-company";
import { clientIp } from "@/lib/site/request";

const STATUS = { invalid: 400, limit: 429, busy: 503, unavailable: 503 } as const;

/** Şirket sayfasındaki "Yapay zekâya sor" kutusu: POST /api/sirket-sor/nvidia { soru } */
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const company = getCompany((await params).slug);
  if (!company) return NextResponse.json({ message: "Şirket bulunamadı" }, { status: 404 });

  // Yalnız sitenin kendi sayfalarından gelen istekler (başka sitelerin kotayı tüketmesine karşı).
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== new URL(request.url).host) {
    return NextResponse.json({ message: "İzin verilmeyen istek" }, { status: 403 });
  }

  const body = (await request.json().catch(() => ({}))) as { soru?: unknown };
  try {
    const result = await askAboutCompany(company, String(body.soru ?? ""), await clientIp());
    if (!result.ok) {
      return NextResponse.json({ message: result.message }, { status: STATUS[result.error] });
    }
    return NextResponse.json(result, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    console.error("[sor] beklenmeyen hata", error);
    return NextResponse.json(
      { message: "Bir sorun oluştu; biraz sonra yeniden deneyin." },
      { status: 500 },
    );
  }
}
