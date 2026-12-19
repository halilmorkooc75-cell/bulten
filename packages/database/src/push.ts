import { generateKeyPairSync } from "node:crypto";
import { inArray } from "drizzle-orm";
import type { Database } from "./client";
import { appSettings } from "./schema/push";

export interface VapidKeys {
  /** Tarayıcıya verilen açık anahtar (base64url, 65 bayt sıkıştırılmamış P-256 noktası). */
  publicKey: string;
  /** Yalnızca sunucuda kalan gizli anahtar (base64url, 32 bayt). */
  privateKey: string;
}

const PUBLIC_KEY = "vapid_public_key";
const PRIVATE_KEY = "vapid_private_key";

/** Web Push (VAPID) için yeni bir P-256 anahtar çifti üretir. */
export function generateVapidKeys(): VapidKeys {
  const { publicKey, privateKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  const pub = publicKey.export({ format: "jwk" });
  const priv = privateKey.export({ format: "jwk" });
  const point = Buffer.concat([
    Buffer.from([0x04]),
    Buffer.from(pub.x!, "base64url"),
    Buffer.from(pub.y!, "base64url"),
  ]);
  return { publicKey: point.toString("base64url"), privateKey: priv.d! };
}

/**
 * Veritabanındaki VAPID anahtarlarını döndürür; yoksa üretip kaydeder. Site ve
 * worker aynı anda üretmeye kalkarsa ilk yazılan kalır, ikisi de onu okur.
 * Böylece kimsenin anahtar oluşturup gizli ayar olarak girmesi gerekmez.
 */
export async function getVapidKeys(db: Database): Promise<VapidKeys> {
  const read = async () => {
    const rows = await db
      .select({ key: appSettings.key, value: appSettings.value })
      .from(appSettings)
      .where(inArray(appSettings.key, [PUBLIC_KEY, PRIVATE_KEY]));
    const map = new Map(rows.map((row) => [row.key, row.value]));
    const publicKey = map.get(PUBLIC_KEY);
    const privateKey = map.get(PRIVATE_KEY);
    return publicKey && privateKey ? { publicKey, privateKey } : null;
  };
  const existing = await read();
  if (existing) return existing;

  const fresh = generateVapidKeys();
  await db.transaction(async (tx) => {
    // İki anahtar birlikte yazılır; yarım çift kalmaz.
    const inserted = await tx
      .insert(appSettings)
      .values({ key: PUBLIC_KEY, value: fresh.publicKey })
      .onConflictDoNothing()
      .returning({ key: appSettings.key });
    if (inserted.length > 0) {
      await tx.insert(appSettings).values({ key: PRIVATE_KEY, value: fresh.privateKey });
    }
  });
  const stored = await read();
  if (!stored) throw new Error("VAPID anahtarları kaydedilemedi");
  return stored;
}
