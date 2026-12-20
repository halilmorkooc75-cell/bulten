import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { askAboutStory } from "@/lib/site/ask-story";
import { clientIp } from "@/lib/site/request";
import { getPublicStory } from "@/lib/site/stories";

const STATUS = { invalid: 400, limit: 429, busy: 503, unavailable: 503 } as const;

/** Haber sayfasındaki "Bu ne anlama geliyor?" kutusu: POST /api/haber-sor/<haber> { soru } */
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  // Yalnız sitenin kendi sayfalarından gelen istekler (başka sitelerin kotayı tüketmesine karşı).
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== new URL(request.url).host) {
    return NextResponse.json({ message: "İzin verilmeyen istek" }, { status: 403 });
  }

  try {
    const story = await getPublicStory(getDb(), (await params).slug);
    const summary = story?.summaries.find((row) => row.lang === "tr") ?? story?.summaries[0];
    if (!story || !summary) {
      return NextResponse.json({ message: "Haber bulunamadı" }, { status: 404 });
    }
    const body = (await request.json().catch(() => ({}))) as { soru?: unknown };
    const result = await askAboutStory(
      // Özet yenilenirse önbellekteki eski yanıtlar kullanılmaz.
      `${story.id}:${summary.updatedAt.getTime()}`,
      {
        title: summary.title,
        whatHappened: summary.whatHappened,
        whyItMatters: summary.whyItMatters,
        aiBrief: summary.aiBrief,
        sourceTitles: story.rawItems.map((item) => item.title),
        publishedAt: story.publishedAt?.toISOString() ?? null,
      },
      String(body.soru ?? ""),
      await clientIp(),
    );
    if (!result.ok) {
      return NextResponse.json({ message: result.message }, { status: STATUS[result.error] });
    }
    return NextResponse.json(result, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    console.error("[haber-sor] beklenmeyen hata", error);
    return NextResponse.json(
      { message: "Bir sorun oluştu; biraz sonra yeniden deneyin." },
      { status: 500 },
    );
  }
}
