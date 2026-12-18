import { NextResponse, type NextRequest } from "next/server";
import { getCurrentAdmin } from "@/lib/auth/session";
import { isSubscriberView, listSubscribers, subscribersToCsv } from "@/lib/admin/subscribers";
import { getDb } from "@/lib/db";

/** Abone listesini Excel'de açılabilen CSV olarak indirir (yalnız yöneticiler). */
export async function GET(request: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.redirect(new URL("/admin/giris", request.url));

  const params = request.nextUrl.searchParams;
  const gorunum = params.get("gorunum");
  const view = isSubscriberView(gorunum) ? gorunum : "all";
  const search = (params.get("ara") ?? "").trim().slice(0, 100);
  const { rows } = await listSubscribers(getDb(), { view, search, pageSize: null });
  const date = new Date().toISOString().slice(0, 10);

  return new NextResponse(subscribersToCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="aboneler-${date}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
