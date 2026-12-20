import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { clientIp } from "@/lib/site/request";
import { compareSources, getSourceComparison } from "@/lib/site/source-compare";
import { getPublicStory } from "@/lib/site/stories";

const STATUS = { invalid: 400, limit: 429, busy: 503, unavailable: 503 } as const;

/** Haber sayfasındaki "Yapay zekâ ile karşılaştır" düğmesi: POST /api/kaynak-karsilastir/<slug> */
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  // Yalnız sitenin kendi sayfalarından gelen istekler (başka sitelerin kotayı tüketmesine karşı).
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== new URL(request.url).host) {
    return NextResponse.json({ message: "İzin verilmeyen istek" }, { status: 403 });
  }
  try {
    const db = getDb();
    const story = await getPublicStory(db, (await params).slug);
    if (!story) return NextResponse.json({ message: "Haber bulunamadı" }, { status: 404 });
    const columns = await getSourceComparison(db, story);
    const result = await compareSources(columns, await clientIp());
    if (!result.ok) {
      return NextResponse.json({ message: result.message }, { status: STATUS[result.error] });
    }
    return NextResponse.json(result, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    console.error("[karsilastir] beklenmeyen hata", error);
    return NextResponse.json(
      { message: "Bir sorun oluştu; biraz sonra yeniden deneyin." },
      { status: 500 },
    );
  }
}
