import { z } from "zod";
import { getVapidKeys } from "@bulten/database/push";
import { getDb } from "@/lib/db";
import { deletePushSubscription, savePushSubscription, subscriptionSchema } from "@/lib/push";

export const dynamic = "force-dynamic";

/**
 * "Çok önemli" haber bildirimleri (Web Push).
 * GET: tarayıcının abone olurken kullanacağı açık anahtar.
 * POST: bildirime izin veren tarayıcının kaydı. DELETE: kaydın silinmesi.
 * Yalnızca tarayıcının push adresi ve şifreleme anahtarları saklanır.
 */
export async function GET() {
  try {
    const { publicKey } = await getVapidKeys(getDb());
    return Response.json({ publicKey }, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    console.error("[bildirim] anahtar okunamadı", error);
    return Response.json({ error: "Bildirimler şu an kullanılamıyor." }, { status: 503 });
  }
}

async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const parsed = subscriptionSchema.safeParse(await readJson(request));
  if (!parsed.success) {
    return Response.json({ error: "Geçersiz bildirim kaydı." }, { status: 400 });
  }
  try {
    const result = await savePushSubscription(getDb(), parsed.data);
    if (result === "full") {
      return Response.json({ error: "Bildirim kaydı şu an alınamıyor." }, { status: 503 });
    }
    return new Response(null, { status: 204 });
  } catch (error) {
    console.error("[bildirim] kayıt yazılamadı", error);
    return Response.json({ error: "Bildirimler şu an kullanılamıyor." }, { status: 503 });
  }
}

const deleteSchema = z.object({ endpoint: z.string().min(1).max(1000) });

export async function DELETE(request: Request) {
  const parsed = deleteSchema.safeParse(await readJson(request));
  if (!parsed.success) return new Response(null, { status: 400 });
  try {
    await deletePushSubscription(getDb(), parsed.data.endpoint);
  } catch (error) {
    console.error("[bildirim] kayıt silinemedi", error);
  }
  return new Response(null, { status: 204 });
}
