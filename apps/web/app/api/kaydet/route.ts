import { z } from "zod";
import { getCurrentMember } from "@/lib/auth/member-session";
import { getDb } from "@/lib/db";
import { listSavedStoryIds, MAX_SAVED_STORIES, setStorySaved } from "@/lib/saved";

export const dynamic = "force-dynamic";

const noStore = { "cache-control": "no-store" };

/**
 * "Kaydet" düğmesi. GET: giriş yapan üyenin kaydettiği haberler.
 * POST: { storyId, save } ile haberi kaydeder ya da kayıttan çıkarır.
 */
export async function GET() {
  const member = await getCurrentMember();
  if (!member) return Response.json({ member: false, ids: [] }, { headers: noStore });
  try {
    const ids = await listSavedStoryIds(getDb(), member.id);
    return Response.json({ member: true, ids }, { headers: noStore });
  } catch (error) {
    console.error("[kaydet] liste okunamadı", error);
    return Response.json({ error: "Kaydetme şu an kullanılamıyor." }, { status: 503 });
  }
}

const bodySchema = z.object({ storyId: z.uuid(), save: z.boolean() });

export async function POST(request: Request) {
  const member = await getCurrentMember();
  if (!member) return Response.json({ error: "Giriş yapın." }, { status: 401 });
  let body: unknown = null;
  try {
    body = await request.json();
  } catch {
    // Boş ya da bozuk gövde aşağıda reddedilir.
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "Geçersiz istek." }, { status: 400 });
  try {
    const result = await setStorySaved(getDb(), member.id, parsed.data.storyId, parsed.data.save);
    if (result === "not_found") {
      return Response.json({ error: "Haber bulunamadı." }, { status: 404 });
    }
    if (result === "full") {
      return Response.json(
        { error: `En çok ${MAX_SAVED_STORIES} haber kaydedebilirsiniz.` },
        { status: 409 },
      );
    }
    return Response.json({ saved: result === "saved" }, { headers: noStore });
  } catch (error) {
    console.error("[kaydet] kayıt yazılamadı", error);
    return Response.json({ error: "Kaydetme şu an kullanılamıyor." }, { status: 503 });
  }
}
