import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { schema, type DatabaseConnection } from "@bulten/database";
import {
  CONFIRM_RESEND_COOLDOWN_MS,
  CONFIRM_TOKEN_TTL_MS,
  confirmSubscription,
  subscribe,
  unsubscribe,
  updatePreferences,
} from "@/lib/subscribers";
import { connectTestDatabase, databaseUrl } from "./helpers";

describe.skipIf(!databaseUrl)("abonelik", () => {
  let conn: DatabaseConnection;
  const emails: string[] = [];
  const newEmail = () => {
    const email = `abone-${randomUUID()}@example.com`;
    emails.push(email);
    return email;
  };
  const row = (email: string) =>
    conn.db.query.subscribers.findFirst({ where: eq(schema.subscribers.email, email) });

  beforeAll(async () => {
    conn = await connectTestDatabase();
  });

  afterAll(async () => {
    for (const email of emails) {
      await conn?.db.delete(schema.subscribers).where(eq(schema.subscribers.email, email));
    }
    await conn?.close();
  });

  it("çift onay: kayıt beklemede başlar, bağlantıyla aktifleşir", async () => {
    const email = newEmail();
    const result = await subscribe(conn.db, {
      email: `  ${email.toUpperCase()} `,
      ip: "203.0.113.7",
    });
    expect(result.action).toBe("send_confirmation");

    const pending = await row(email);
    expect(pending?.status).toBe("pending");
    expect(pending?.consentIp).toBe("203.0.113.7");
    expect(pending?.consentAt).toBeInstanceOf(Date);
    // Token'ın kendisi değil, yalnızca özeti saklanır.
    if (result.action === "send_confirmation") {
      expect(pending?.confirmToken).not.toBe(result.confirmToken);
      const confirmed = await confirmSubscription(conn.db, result.confirmToken);
      expect(confirmed?.email).toBe(email);
      // İkinci kullanım geçersiz.
      expect(await confirmSubscription(conn.db, result.confirmToken)).toBeNull();
    }
    const active = await row(email);
    expect(active?.status).toBe("active");
    expect(active?.confirmToken).toBeNull();

    // Aktif aboneye yeni onay e-postası gitmez.
    expect((await subscribe(conn.db, { email })).action).toBe("none");
  });

  it("geçersiz IP saklanmaz, kısa sürede ikinci onay e-postası gitmez", async () => {
    const email = newEmail();
    const now = new Date();
    await subscribe(conn.db, { email, ip: "sahte" }, now);
    expect((await row(email))?.consentIp).toBeNull();
    expect((await subscribe(conn.db, { email }, new Date(now.getTime() + 60_000))).action).toBe(
      "none",
    );
    const later = new Date(now.getTime() + CONFIRM_RESEND_COOLDOWN_MS + 1000);
    expect((await subscribe(conn.db, { email }, later)).action).toBe("send_confirmation");
  });

  it("süresi dolan onay bağlantısı çalışmaz", async () => {
    const email = newEmail();
    const issuedAt = new Date(Date.now() - CONFIRM_TOKEN_TTL_MS - 1000);
    const result = await subscribe(conn.db, { email }, issuedAt);
    if (result.action !== "send_confirmation") throw new Error("onay bekleniyordu");
    expect(await confirmSubscription(conn.db, result.confirmToken)).toBeNull();
    expect((await row(email))?.status).toBe("pending");
  });

  it("abonelikten çıkış ve yeniden abone olma", async () => {
    const email = newEmail();
    const first = await subscribe(conn.db, { email });
    if (first.action !== "send_confirmation") throw new Error("onay bekleniyordu");
    await confirmSubscription(conn.db, first.confirmToken);
    const { unsubscribeToken } = (await row(email))!;

    expect(await unsubscribe(conn.db, unsubscribeToken)).toEqual({ email });
    expect((await row(email))?.status).toBe("unsubscribed");
    // Tekrar çağırmak zararsız.
    expect(await unsubscribe(conn.db, unsubscribeToken)).toEqual({ email });
    expect(await unsubscribe(conn.db, "uydurma")).toBeNull();

    // Yeniden abone olunca yine çift onay gerekir.
    const again = await subscribe(conn.db, { email });
    expect(again.action).toBe("send_confirmation");
    expect((await row(email))?.status).toBe("pending");
  });

  it("hatalı ya da şikâyetçi adrese onay e-postası gönderilmez", async () => {
    const email = newEmail();
    await subscribe(conn.db, { email });
    await conn.db
      .update(schema.subscribers)
      .set({ status: "complained" })
      .where(eq(schema.subscribers.email, email));
    expect((await subscribe(conn.db, { email })).action).toBe("none");
  });

  it("anlık abonelik konu filtresiyle kaydedilir ve sonradan değiştirilebilir", async () => {
    const email = newEmail();
    const result = await subscribe(conn.db, {
      email,
      preferences: {
        frequency: "instant",
        keywords: ["chatgpt", "claude"],
        categories: ["llm"],
        dailyDigest: false,
        weeklyReport: false,
      },
    });
    expect(result.action).toBe("send_confirmation");
    let saved = await row(email);
    expect(saved?.frequency).toBe("instant");
    expect(saved?.keywords).toEqual(["chatgpt", "claude"]);
    expect(saved?.categories).toEqual(["llm"]);

    // Onay beklerken formu yeniden dolduran kişinin son seçimi geçerli.
    await subscribe(conn.db, {
      email,
      preferences: {
        frequency: "instant",
        keywords: ["gemini"],
        categories: [],
        dailyDigest: false,
        weeklyReport: false,
      },
    });
    saved = await row(email);
    expect(saved?.keywords).toEqual(["gemini"]);

    const token = saved!.unsubscribeToken;
    expect(
      await updatePreferences(conn.db, token, {
        frequency: "weekly",
        keywords: ["yok sayılır"],
        categories: ["llm"],
        dailyDigest: false,
        weeklyReport: false,
      }),
    ).toBe(true);
    saved = await row(email);
    expect(saved?.frequency).toBe("weekly");
    expect(saved?.keywords).toEqual([]);
    expect(saved?.categories).toEqual([]);

    expect(
      await updatePreferences(conn.db, "uydurma", {
        frequency: "instant",
        keywords: [],
        categories: [],
        dailyDigest: false,
        weeklyReport: false,
      }),
    ).toBe(false);
    await unsubscribe(conn.db, token);
    expect(
      await updatePreferences(conn.db, token, {
        frequency: "instant",
        keywords: [],
        categories: [],
        dailyDigest: false,
        weeklyReport: false,
      }),
    ).toBe(false);
  });
});
