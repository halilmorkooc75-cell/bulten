import { Resend } from "resend";
import { parseEnv } from "@bulten/config/env";
import { getDb } from "@/lib/db";
import { recordWebhookEvent, type ResendWebhookEvent } from "@/lib/email-events";

export const dynamic = "force-dynamic";

/**
 * Resend olayları: teslim, açılma, tıklama, geri dönme, şikâyet. İmza
 * doğrulanmadan hiçbir şey kaydedilmez. Resend panelinde webhook adresi
 * olarak `<SITE_URL>/api/webhooks/resend` girilir.
 */
export async function POST(request: Request) {
  const { RESEND_API_KEY, RESEND_WEBHOOK_SECRET } = parseEnv([
    "RESEND_API_KEY",
    "RESEND_WEBHOOK_SECRET",
  ]);
  if (!RESEND_API_KEY || !RESEND_WEBHOOK_SECRET) {
    return new Response("webhook ayarlı değil", { status: 503 });
  }

  const payload = await request.text();
  const header = (name: string) =>
    request.headers.get(`svix-${name}`) ?? request.headers.get(`webhook-${name}`) ?? "";
  const id = header("id");

  let event: ResendWebhookEvent;
  try {
    event = new Resend(RESEND_API_KEY).webhooks.verify({
      payload,
      headers: { id, timestamp: header("timestamp"), signature: header("signature") },
      webhookSecret: RESEND_WEBHOOK_SECRET,
    }) as ResendWebhookEvent;
  } catch {
    return new Response("imza geçersiz", { status: 401 });
  }

  const outcome = await recordWebhookEvent(getDb(), id, event);
  return Response.json({ outcome });
}
