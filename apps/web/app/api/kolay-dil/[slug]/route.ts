import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { clientIp } from "@/lib/site/request";
import { simplifyStory } from "@/lib/site/simplify";
import { getPublicStory } from "@/lib/site/stories";

const STATUS = { limit: 429, busy: 503, unavailable: 503 } as const;

/** "Kolay dille anlat" düğmesi: POST /api/kolay-dil/<haber> → haberin sade dilli özeti. */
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
    const result = await simplifyStory(
      // Özet yenilenirse eski kolay dil metni kullanılmaz.
      `${story.id}:${summary.updatedAt.getTime()}`,
      {
        title: summary.title,
        whatHappened: summary.whatHappened,
        whyItMatters: summary.whyItMatters,
      },
      await clientIp(),
    );
    if (!result.ok) {
      return NextResponse.json({ message: result.message }, { status: STATUS[result.error] });
    }
    return NextResponse.json(result, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    console.error("[kolay-dil] beklenmeyen hata", error);
    return NextResponse.json(
      { message: "Bir sorun oluştu; biraz sonra yeniden deneyin." },
      { status: 500 },
    );
  }
}
