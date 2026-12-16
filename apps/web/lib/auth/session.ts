import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getDb } from "@/lib/db";
import { deleteSession, findSessionAdmin, type AdminUser } from "./service";

const COOKIE_NAME = "bulten_admin";

/** Aynı istek içinde oturum yalnızca bir kez sorgulanır. */
export const getCurrentAdmin = cache(async (): Promise<AdminUser | null> => {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!token) return null;
  return findSessionAdmin(getDb(), token);
});

/** Panel sayfaları ve her server action başında çağrılır. */
export async function requireAdmin(): Promise<AdminUser> {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/admin/giris");
  return admin;
}

export async function startSession(sessionToken: string, expiresAt: Date): Promise<void> {
  (await cookies()).set(COOKIE_NAME, sessionToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function endSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (token) await deleteSession(getDb(), token);
  store.delete(COOKIE_NAME);
}
