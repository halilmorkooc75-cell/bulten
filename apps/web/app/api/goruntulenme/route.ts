import { getDb } from "@/lib/db";
import { isBotUserAgent, normalizePagePath, recordPageView } from "@/lib/page-views";

export const dynamic = "force-dynamic";

/**
 * Site sayfaları açıldığında tarayıcı buraya yalnızca sayfa yolunu gönderir;
 * o günün o sayfa için sayacı bir artar. IP, çerez veya tarayıcı bilgisi saklanmaz.
 */
export async function POST(request: Request) {
  if (isBotUserAgent(request.headers.get("user-agent"))) {
    return new Response(null, { status: 204 });
  }
  let path: string | null;
  try {
    const body = (await request.json()) as { path?: unknown };
    path = normalizePagePath(body?.path);
  } catch {
    path = null;
  }
  if (!path) return new Response(null, { status: 400 });
  try {
    await recordPageView(getDb(), path);
  } catch (error) {
    // Sayaç hatası ziyaretçiye yansımasın.
    console.error("[goruntulenme] sayaç güncellenemedi", error);
  }
  return new Response(null, { status: 204 });
}
