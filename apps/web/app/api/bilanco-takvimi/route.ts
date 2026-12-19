import { NextResponse } from "next/server";
import { getEarnings } from "@/lib/site/earnings";

/** Takvim sayfasındaki şirket bilanço açıklama tarihleri: /api/bilanco-takvimi */
export async function GET() {
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" });
  const events = await getEarnings(today);
  return NextResponse.json(events, {
    headers: { "cache-control": "public, max-age=600, s-maxage=3600" },
  });
}
