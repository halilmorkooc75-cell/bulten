import { getDb } from "@/lib/db";
import { unsubscribe } from "@/lib/subscribers";

export const dynamic = "force-dynamic";

/**
 * Tek tıkla çıkış (RFC 8058). Bülten e-postalarının List-Unsubscribe
 * başlığı bu adresi gösterir; Gmail ve Outlook "Aboneliği iptal et"
 * düğmesine basıldığında buraya POST atar.
 */
export async function POST(request: Request) {
  const token = new URL(request.url).searchParams.get("token");
  if (!token) return new Response("token eksik", { status: 400 });
  const done = await unsubscribe(getDb(), token);
  return new Response(done ? "ok" : "bulunamadı", { status: done ? 200 : 404 });
}
