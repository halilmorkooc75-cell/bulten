import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { getDb } from "@/lib/db";
import { INTEREST_COOKIE } from "@/lib/site/interests";
import { deleteMemberSession, findSessionMember, type Member } from "@/lib/members";

const COOKIE_NAME = "bulten_uye";

/**
 * Giriş yapmış ziyaretçi; aynı istek içinde yalnızca bir kez sorgulanır.
 * Veritabanı hatasında (ör. yeni tablo henüz oluşmadıysa) site düşmesin diye
 * giriş yapılmamış sayılır.
 */
export const getCurrentMember = cache(async (): Promise<Member | null> => {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!token) return null;
  try {
    return await findSessionMember(getDb(), token);
  } catch (error) {
    console.error("[uye] oturum okunamadı", error);
    return null;
  }
});

export async function startMemberSession(sessionToken: string, expiresAt: Date): Promise<void> {
  (await cookies()).set(COOKIE_NAME, sessionToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function endMemberSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (token) await deleteMemberSession(getDb(), token);
  store.delete(COOKIE_NAME);
  // Ortak bilgisayarda bir sonraki kişi okunan konuları görmesin.
  store.delete(INTEREST_COOKIE);
}
