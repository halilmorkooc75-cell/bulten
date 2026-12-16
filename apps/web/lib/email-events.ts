import { eq } from "drizzle-orm";
import { z } from "zod";
import { schema, type Database } from "@bulten/database";

const { emailEvents, issueDeliveries, subscribers } = schema;

type EventType = (typeof schema.emailEventType.enumValues)[number];

const TYPES: Record<string, EventType> = {
  "email.sent": "sent",
  "email.delivered": "delivered",
  "email.opened": "opened",
  "email.clicked": "clicked",
  "email.bounced": "bounced",
  "email.complained": "complained",
};

/** Resend webhook gövdesinden ihtiyacımız olan alanlar. */
export interface ResendWebhookEvent {
  type: string;
  created_at: string;
  data: {
    email_id?: string;
    tags?: Record<string, string>;
    bounce?: { type?: string; subType?: string; message?: string };
    click?: { link?: string };
  };
}

const uuid = z.uuid();
const asUuid = (value: string | undefined) => (uuid.safeParse(value).success ? value! : null);

export type RecordOutcome = "recorded" | "duplicate" | "ignored";

/**
 * Doğrulanmış bir webhook olayını kaydeder. Kalıcı geri dönen (hard bounce)
 * ve spam şikâyeti yapan adreslere bir daha gönderilmez.
 */
export async function recordWebhookEvent(
  db: Database,
  webhookId: string,
  event: ResendWebhookEvent,
): Promise<RecordOutcome> {
  const type = TYPES[event.type];
  if (!type) return "ignored";

  let issueId = asUuid(event.data.tags?.issue_id);
  let subscriberId = asUuid(event.data.tags?.subscriber_id);
  // Etiket yoksa (ör. eski e-postalar) gönderim kaydından bul.
  if ((!issueId || !subscriberId) && event.data.email_id) {
    const delivery = await db.query.issueDeliveries.findFirst({
      where: eq(issueDeliveries.providerMessageId, event.data.email_id),
    });
    issueId ??= delivery?.issueId ?? null;
    subscriberId ??= delivery?.subscriberId ?? null;
  }
  const occurredAt = new Date(event.created_at);

  return db.transaction(async (tx) => {
    const inserted = await tx
      .insert(emailEvents)
      .values({
        webhookId,
        type,
        issueId,
        subscriberId,
        providerMessageId: event.data.email_id ?? null,
        url: event.data.click?.link ?? null,
        occurredAt: Number.isNaN(occurredAt.getTime()) ? new Date() : occurredAt,
        payload: event,
      })
      .onConflictDoNothing({ target: emailEvents.webhookId })
      .returning({ id: emailEvents.id });
    if (inserted.length === 0) return "duplicate";

    if (subscriberId) {
      const permanentBounce = type === "bounced" && event.data.bounce?.type === "Permanent";
      if (permanentBounce || type === "complained") {
        await tx
          .update(subscribers)
          .set({ status: permanentBounce ? "bounced" : "complained" })
          .where(eq(subscribers.id, subscriberId));
      }
    }
    return "recorded";
  });
}
