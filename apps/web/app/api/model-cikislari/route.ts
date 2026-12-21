import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getDetectedReleases } from "@/lib/site/model-releases";

export const dynamic = "force-dynamic";

/** Takvim sayfasına otomatik eklenen yeni model çıkışları: /api/model-cikislari */
export async function GET() {
  try {
    const releases = await getDetectedReleases(getDb());
    return NextResponse.json(releases, {
      headers: { "cache-control": "public, max-age=60, s-maxage=300" },
    });
  } catch (error) {
    // Takvim, elle derlenen listeyle açılmaya devam eder.
    console.warn(`[takvim] otomatik çıkışlar okunamadı: ${(error as Error).message}`);
    return NextResponse.json([], { status: 503 });
  }
}
