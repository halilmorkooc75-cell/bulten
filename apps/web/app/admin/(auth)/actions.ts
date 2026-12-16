"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { parseEnv } from "@bulten/config/env";
import { createLoginToken, exchangeLoginToken } from "@/lib/auth/service";
import { endSession, startSession } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { sendLoginLink } from "@/lib/mail";

export interface LoginState {
  sent?: boolean;
  error?: string;
}

const emailSchema = z.email();

export async function requestLogin(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = emailSchema.safeParse(
    String(formData.get("email") ?? "")
      .trim()
      .toLowerCase(),
  );
  if (!parsed.success) return { error: "Geçerli bir e-posta adresi girin." };

  const token = await createLoginToken(getDb(), parsed.data);
  if (token) {
    const { SITE_URL } = parseEnv(["SITE_URL"]);
    const link = new URL("/admin/giris/dogrula", SITE_URL);
    link.searchParams.set("token", token);
    await sendLoginLink(parsed.data, link.toString());
  }
  // Adres kayıtlı olsun olmasın aynı cevap: hangi adreslerin editör olduğu sızmasın.
  return { sent: true };
}

/**
 * Bağlantıdaki token, sayfadaki düğmeye basılınca (POST) kullanılır. Böylece
 * e-posta güvenlik tarayıcılarının bağlantıyı önceden açması token'ı harcamaz.
 */
export async function verifyLogin(formData: FormData): Promise<void> {
  const token = String(formData.get("token") ?? "");
  const session = token ? await exchangeLoginToken(getDb(), token) : null;
  if (!session) redirect("/admin/giris?hata=gecersiz");
  await startSession(session.sessionToken, session.expiresAt);
  redirect("/admin");
}

export async function logout(): Promise<void> {
  await endSession();
  redirect("/admin/giris");
}
