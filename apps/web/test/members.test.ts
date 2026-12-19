import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { schema, type DatabaseConnection } from "@bulten/database";
import {
  activateMembership,
  cancelMembership,
  completeSignup,
  deleteAccount,
  deleteMemberSession,
  findSessionMember,
  loginWithPassword,
  MAX_FAILED_LOGINS,
  MEMBER_EMAIL_COOLDOWN_MS,
  MEMBER_TOKEN_TTL_MS,
  requestPasswordReset,
  requestSignup,
  resetPassword,
} from "@/lib/members";
import { hashPassword, verifyPassword } from "@/lib/password";
import { connectTestDatabase, databaseUrl } from "./helpers";

describe("şifre özeti", () => {
  it("doğru şifreyi kabul eder, yanlışı reddeder", async () => {
    const stored = await hashPassword("gizli-şifre-123");
    expect(stored).not.toContain("gizli");
    expect(await verifyPassword("gizli-şifre-123", stored)).toBe(true);
    expect(await verifyPassword("gizli-sifre-123", stored)).toBe(false);
    expect(await verifyPassword("x", "bozuk")).toBe(false);
  });
});

describe.skipIf(!databaseUrl)("ziyaretçi hesabı ve abonelik", () => {
  let conn: DatabaseConnection;
  const email = `uye-${randomUUID()}@example.com`;
  const password = "ilk-sifre-123";
  // Bekleme süresine takılmamak için her adım ayrı bir "an"da çalışır.
  let clock = Date.now();
  const tick = () => new Date((clock += MEMBER_EMAIL_COOLDOWN_MS + 1000));

  beforeAll(async () => {
    conn = await connectTestDatabase();
  });

  afterAll(async () => {
    await conn?.db.delete(schema.subscribers).where(eq(schema.subscribers.email, email));
    await conn?.close();
  });

  it("e-posta doğrulanmadan hesap açılmaz, şifre geçmez", async () => {
    const result = await requestSignup(conn.db, `  ${email.toUpperCase()} `, password, tick());
    expect(result.action).toBe("send_verification");
    expect((await loginWithPassword(conn.db, email, password)).ok).toBe(false);
    expect(
      await conn.db.query.subscribers.findFirst({ where: eq(schema.subscribers.email, email) }),
    ).toBeUndefined();
  });

  it("aynı adrese kısa sürede ikinci doğrulama e-postası gitmez", async () => {
    const now = new Date(clock + 1000);
    expect((await requestSignup(conn.db, email, password, now)).action).toBe("none");
  });

  it("doğrulama bağlantısı hesabı açar, bir kez kullanılır; sonra şifreyle giriş olur", async () => {
    const result = await requestSignup(conn.db, email, password, tick());
    if (result.action !== "send_verification") throw new Error("token bekleniyordu");

    const session = await completeSignup(conn.db, result.token, new Date(clock));
    expect(session).not.toBeNull();
    expect(await completeSignup(conn.db, result.token, new Date(clock))).toBeNull();
    const pending = await conn.db.query.memberLoginTokens.findMany({
      where: eq(schema.memberLoginTokens.email, email),
    });
    expect(pending.every((row) => row.passwordHash === null)).toBe(true);
    const stored = await conn.db.query.memberPasswords.findFirst();
    expect(stored?.passwordHash).toMatch(/^scrypt\$/);
    expect(stored?.passwordHash).not.toContain(password);

    const member = await findSessionMember(conn.db, session!.sessionToken);
    expect(member?.email).toBe(email);
    expect(member?.status).toBe("pending");

    expect((await requestSignup(conn.db, email, "baska-sifre-1", tick())).action).toBe("exists");

    const login = await loginWithPassword(conn.db, email.toUpperCase(), password);
    expect(login.ok).toBe(true);
    expect((await loginWithPassword(conn.db, email, "yanlis-sifre")).ok).toBe(false);
    expect((await loginWithPassword(conn.db, `yok-${randomUUID()}@x.com`, password)).ok).toBe(
      false,
    );
  });

  it("süresi dolmuş doğrulama bağlantısı reddedilir", async () => {
    const other = `eski-${randomUUID()}@example.com`;
    const issuedAt = new Date(Date.now() - MEMBER_TOKEN_TTL_MS - 1000);
    const result = await requestSignup(conn.db, other, password, issuedAt);
    if (result.action !== "send_verification") throw new Error("token bekleniyordu");
    expect(await completeSignup(conn.db, result.token)).toBeNull();
  });

  it(`${MAX_FAILED_LOGINS} hatalı denemede kilitlenir; şifre yenileme kilidi açar`, async () => {
    for (let i = 0; i < MAX_FAILED_LOGINS; i++) {
      await loginWithPassword(conn.db, email, "yanlis-sifre");
    }
    const locked = await loginWithPassword(conn.db, email, password);
    expect(locked).toEqual({ ok: false, reason: "locked" });

    const token = await requestPasswordReset(conn.db, email, tick());
    expect(token).toBeTruthy();
    const session = await resetPassword(conn.db, token!, "yeni-sifre-456");
    expect(session).not.toBeNull();
    expect(await resetPassword(conn.db, token!, "baska-789")).toBeNull();

    expect((await loginWithPassword(conn.db, email, password)).ok).toBe(false);
    expect((await loginWithPassword(conn.db, email, "yeni-sifre-456")).ok).toBe(true);
  });

  it("şifresi olmayan adres (ör. eski abone) şifremi unuttum ile şifre koyabilir", async () => {
    const old = `eski-abone-${randomUUID()}@example.com`;
    const token = await requestPasswordReset(conn.db, old);
    expect(token).toBeTruthy();
    expect(await resetPassword(conn.db, token!, "eski-abone-sifre")).not.toBeNull();
    expect((await loginWithPassword(conn.db, old, "eski-abone-sifre")).ok).toBe(true);
    await conn.db.delete(schema.subscribers).where(eq(schema.subscribers.email, old));
  });

  it("giriş yapan kişi abone olur, tercih değiştirir ve ayrılır; durum kalıcıdır", async () => {
    const login = await loginWithPassword(conn.db, email, "yeni-sifre-456");
    if (!login.ok) throw new Error("giriş bekleniyordu");
    const token = login.session.sessionToken;
    const member = (await findSessionMember(conn.db, token))!;

    await activateMembership(
      conn.db,
      member.id,
      {
        frequency: "instant",
        keywords: ["claude"],
        categories: [],
        dailyDigest: false,
        weeklyReport: false,
      },
      "203.0.113.5",
    );
    let current = await findSessionMember(conn.db, token);
    expect(current?.status).toBe("active");
    expect(current?.keywords).toEqual(["claude"]);
    expect(current?.consentAt).not.toBeNull();

    await activateMembership(
      conn.db,
      member.id,
      { frequency: "weekly", keywords: [], categories: [], dailyDigest: true, weeklyReport: false },
      null,
    );
    current = await findSessionMember(conn.db, token);
    expect(current?.frequency).toBe("weekly");
    expect(current?.dailyDigest).toBe(true);
    expect(current?.weeklyReport).toBe(false);

    await cancelMembership(conn.db, member.id);
    current = await findSessionMember(conn.db, token);
    expect(current?.status).toBe("unsubscribed");

    await deleteMemberSession(conn.db, token);
    expect(await findSessionMember(conn.db, token)).toBeNull();
  });

  it("hesabımı sil: yanlış şifrede silmez, doğru şifrede tüm kişisel veriyi siler", async () => {
    const login = await loginWithPassword(conn.db, email, "yeni-sifre-456");
    if (!login.ok) throw new Error("giriş bekleniyordu");
    const token = login.session.sessionToken;
    const member = (await findSessionMember(conn.db, token))!;
    await conn.db.insert(schema.emailEvents).values({ subscriberId: member.id, type: "delivered" });
    await requestPasswordReset(conn.db, email, tick());

    expect(await deleteAccount(conn.db, member.id, "yanlis-sifre")).toEqual({
      ok: false,
      reason: "invalid",
    });
    expect(await findSessionMember(conn.db, token)).not.toBeNull();

    expect(await deleteAccount(conn.db, member.id, "yeni-sifre-456")).toEqual({ ok: true });
    expect(await findSessionMember(conn.db, token)).toBeNull();
    expect(
      await conn.db.query.subscribers.findFirst({ where: eq(schema.subscribers.email, email) }),
    ).toBeUndefined();
    expect(
      await conn.db.query.memberPasswords.findFirst({
        where: eq(schema.memberPasswords.subscriberId, member.id),
      }),
    ).toBeUndefined();
    expect(
      await conn.db.query.emailEvents.findFirst({
        where: eq(schema.emailEvents.subscriberId, member.id),
      }),
    ).toBeUndefined();
    expect(
      await conn.db.query.memberLoginTokens.findFirst({
        where: eq(schema.memberLoginTokens.email, email),
      }),
    ).toBeUndefined();
    expect((await loginWithPassword(conn.db, email, "yeni-sifre-456")).ok).toBe(false);
  });
});
