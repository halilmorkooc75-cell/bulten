import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { schema, type DatabaseConnection } from "@bulten/database";
import {
  activateMembership,
  cancelMembership,
  createMemberLoginToken,
  deleteMemberSession,
  exchangeMemberLoginToken,
  findSessionMember,
  MEMBER_LOGIN_COOLDOWN_MS,
  MEMBER_LOGIN_TOKEN_TTL_MS,
} from "@/lib/members";
import { connectTestDatabase, databaseUrl } from "./helpers";

describe.skipIf(!databaseUrl)("ziyaretçi girişi ve abonelik", () => {
  let conn: DatabaseConnection;
  const email = `uye-${randomUUID()}@example.com`;

  beforeAll(async () => {
    conn = await connectTestDatabase();
  });

  afterAll(async () => {
    await conn?.db.delete(schema.subscribers).where(eq(schema.subscribers.email, email));
    await conn?.close();
  });

  it("giriş bağlantısı bir kez kullanılır, abone kaydı açar ama abone yapmaz", async () => {
    const token = await createMemberLoginToken(conn.db, `  ${email.toUpperCase()} `);
    expect(token).toBeTruthy();

    const session = await exchangeMemberLoginToken(conn.db, token!);
    expect(session).not.toBeNull();
    expect(await exchangeMemberLoginToken(conn.db, token!)).toBeNull();

    const member = await findSessionMember(conn.db, session!.sessionToken);
    expect(member?.email).toBe(email);
    expect(member?.status).toBe("pending");
  });

  it("aynı adrese kısa sürede ikinci bağlantı gönderilmez", async () => {
    const other = `bekle-${randomUUID()}@example.com`;
    const now = new Date();
    expect(await createMemberLoginToken(conn.db, other, now)).toBeTruthy();
    expect(await createMemberLoginToken(conn.db, other, new Date(now.getTime() + 1000))).toBeNull();
    expect(
      await createMemberLoginToken(
        conn.db,
        other,
        new Date(now.getTime() + MEMBER_LOGIN_COOLDOWN_MS + 1000),
      ),
    ).toBeTruthy();
  });

  it("süresi dolmuş bağlantı reddedilir", async () => {
    const issuedAt = new Date(Date.now() - MEMBER_LOGIN_TOKEN_TTL_MS - 1000);
    const token = await createMemberLoginToken(
      conn.db,
      `eski-${randomUUID()}@example.com`,
      issuedAt,
    );
    expect(await exchangeMemberLoginToken(conn.db, token!)).toBeNull();
  });

  it("giriş yapan kişi abone olur, tercih değiştirir ve ayrılır; durum kalıcıdır", async () => {
    await new Promise((r) => setTimeout(r, 10));
    const token = await createMemberLoginToken(
      conn.db,
      email,
      new Date(Date.now() + MEMBER_LOGIN_COOLDOWN_MS * 2),
    );
    const session = await exchangeMemberLoginToken(conn.db, token!);
    const member = (await findSessionMember(conn.db, session!.sessionToken))!;

    await activateMembership(
      conn.db,
      member.id,
      { frequency: "instant", keywords: ["claude"], categories: [] },
      "203.0.113.5",
    );
    let current = await findSessionMember(conn.db, session!.sessionToken);
    expect(current?.status).toBe("active");
    expect(current?.frequency).toBe("instant");
    expect(current?.keywords).toEqual(["claude"]);
    expect(current?.consentAt).not.toBeNull();

    await activateMembership(
      conn.db,
      member.id,
      { frequency: "weekly", keywords: [], categories: [] },
      null,
    );
    current = await findSessionMember(conn.db, session!.sessionToken);
    expect(current?.frequency).toBe("weekly");

    await cancelMembership(conn.db, member.id);
    current = await findSessionMember(conn.db, session!.sessionToken);
    expect(current?.status).toBe("unsubscribed");

    await deleteMemberSession(conn.db, session!.sessionToken);
    expect(await findSessionMember(conn.db, session!.sessionToken)).toBeNull();
  });
});
