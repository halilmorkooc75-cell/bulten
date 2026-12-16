import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { schema, type DatabaseConnection } from "@bulten/database";
import {
  createLoginToken,
  deleteSession,
  exchangeLoginToken,
  findSessionAdmin,
  hashToken,
  LOGIN_TOKEN_TTL_MS,
} from "@/lib/auth/service";
import { connectTestDatabase, databaseUrl } from "./helpers";

describe.skipIf(!databaseUrl)("editör girişi", () => {
  let conn: DatabaseConnection;
  const email = `editor-${randomUUID()}@example.com`;

  beforeAll(async () => {
    conn = await connectTestDatabase();
    await conn.db.insert(schema.adminUsers).values({ email, name: "Test Editör" });
  });

  afterAll(async () => {
    await conn?.db.delete(schema.adminUsers).where(eq(schema.adminUsers.email, email));
    await conn?.close();
  });

  it("kayıtlı olmayan adres için token üretmez", async () => {
    expect(await createLoginToken(conn.db, `yok-${randomUUID()}@example.com`)).toBeNull();
  });

  it("token yalnızca özetiyle saklanır ve bir kez kullanılabilir", async () => {
    const token = await createLoginToken(conn.db, `  ${email.toUpperCase()} `);
    expect(token).toBeTruthy();

    const stored = await conn.db.query.adminLoginTokens.findFirst({
      where: eq(schema.adminLoginTokens.tokenHash, hashToken(token!)),
    });
    expect(stored).toBeDefined();

    const session = await exchangeLoginToken(conn.db, token!);
    expect(session).not.toBeNull();
    expect(await exchangeLoginToken(conn.db, token!)).toBeNull();

    const admin = await findSessionAdmin(conn.db, session!.sessionToken);
    expect(admin?.email).toBe(email);

    await deleteSession(conn.db, session!.sessionToken);
    expect(await findSessionAdmin(conn.db, session!.sessionToken)).toBeNull();
  });

  it("süresi dolmuş token reddedilir", async () => {
    const issuedAt = new Date(Date.now() - LOGIN_TOKEN_TTL_MS - 1000);
    const token = await createLoginToken(conn.db, email, issuedAt);
    expect(await exchangeLoginToken(conn.db, token!)).toBeNull();
  });

  it("geçersiz oturum token'ı editör döndürmez", async () => {
    expect(await findSessionAdmin(conn.db, "uydurma-token")).toBeNull();
  });
});
