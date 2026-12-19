import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { schema, type Database } from "@bulten/database";

const { pushSubscriptions } = schema;

/**
 * Bildirim adresleri yalnızca tarayıcıların bilinen push servislerinden olabilir.
 * Böylece worker'ın istek attığı adresler başkası tarafından seçilemez.
 */
const PUSH_HOSTS = [
  /^fcm\.googleapis\.com$/,
  /^android\.googleapis\.com$/,
  /^updates\.push\.services\.mozilla\.com$/,
  /^([a-z0-9-]+\.)*push\.apple\.com$/,
  /^([a-z0-9-]+\.)*notify\.windows\.com$/,
];

/** Kötüye kullanıma karşı tablonun üst sınırı. */
export const MAX_PUSH_SUBSCRIPTIONS = 100_000;

export function isAllowedPushEndpoint(endpoint: string): boolean {
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port) return false;
  return PUSH_HOSTS.some((host) => host.test(url.hostname));
}

const base64url = z
  .string()
  .min(16)
  .max(200)
  .regex(/^[A-Za-z0-9_-]+=*$/);

export const subscriptionSchema = z.object({
  endpoint: z.string().max(1000).refine(isAllowedPushEndpoint, "Geçersiz bildirim adresi"),
  keys: z.object({ p256dh: base64url, auth: base64url }),
});

export type PushSubscriptionInput = z.infer<typeof subscriptionSchema>;

/** Tarayıcının bildirim kaydını ekler ya da anahtarlarını günceller. */
export async function savePushSubscription(
  db: Database,
  input: PushSubscriptionInput,
): Promise<"saved" | "full"> {
  const [count] = await db.select({ n: sql<number>`count(*)::int` }).from(pushSubscriptions);
  if ((count?.n ?? 0) >= MAX_PUSH_SUBSCRIPTIONS) {
    const [existing] = await db
      .select({ id: pushSubscriptions.id })
      .from(pushSubscriptions)
      .where(eq(pushSubscriptions.endpoint, input.endpoint));
    if (!existing) return "full";
  }
  await db
    .insert(pushSubscriptions)
    .values({ endpoint: input.endpoint, p256dh: input.keys.p256dh, auth: input.keys.auth })
    .onConflictDoUpdate({
      target: pushSubscriptions.endpoint,
      set: { p256dh: input.keys.p256dh, auth: input.keys.auth, failures: 0 },
    });
  return "saved";
}

export async function deletePushSubscription(db: Database, endpoint: string): Promise<void> {
  await db.delete(pushSubscriptions).where(eq(pushSubscriptions.endpoint, endpoint));
}
