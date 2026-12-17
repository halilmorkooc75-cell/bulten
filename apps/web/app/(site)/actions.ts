"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { getCurrentMember, endMemberSession, startMemberSession } from "@/lib/auth/member-session";
import { sendMemberLoginLink, subscriptionsOpen } from "@/lib/mail";
import {
  activateMembership,
  cancelMembership,
  createMemberLoginToken,
  exchangeMemberLoginToken,
} from "@/lib/members";
import { clientIp, siteUrl } from "@/lib/site/request";
import { parseKeywords } from "@bulten/config/topics";
import { listPublicCategories } from "@/lib/site/stories";
import {
  confirmSubscription,
  normalizeEmail,
  unsubscribe,
  updatePreferences,
  type Preferences,
} from "@/lib/subscribers";

export interface LoginState {
  sent?: boolean;
  error?: string;
}

const emailSchema = z.email();

/** Formdaki haftalık/anlık seçimi ve konu filtresi. Bilinmeyen kategoriler atılır. */
async function readPreferences(formData: FormData): Promise<Preferences> {
  if (formData.get("frequency") !== "instant") {
    return { frequency: "weekly", keywords: [], categories: [] };
  }
  const known = new Set((await listPublicCategories(getDb())).map((tag) => tag.slug));
  return {
    frequency: "instant",
    keywords: parseKeywords(String(formData.get("keywords") ?? "")),
    categories: formData
      .getAll("categories")
      .map(String)
      .filter((slug) => known.has(slug)),
  };
}

/** Ziyaretçi e-postasını girer; adrese tek kullanımlık giriş bağlantısı gider. */
export async function requestMemberLogin(
  _prev: LoginState,
  formData: FormData,
): Promise<LoginState> {
  // Botlar için gizli alan: insanlar görmez, doldurulmuşsa sessizce başarılı say.
  if (String(formData.get("website") ?? "")) return { sent: true };

  if (!subscriptionsOpen()) {
    return { error: "E-posta ile giriş henüz açılmadı. Lütfen daha sonra tekrar deneyin." };
  }

  const email = emailSchema.safeParse(normalizeEmail(String(formData.get("email") ?? "")));
  if (!email.success) return { error: "Geçerli bir e-posta adresi girin." };

  const token = await createMemberLoginToken(getDb(), email.data);
  if (token) {
    try {
      await sendMemberLoginLink(email.data, siteUrl("/giris/dogrula", { token }));
    } catch (error) {
      console.error("[uye-giris] e-posta gönderilemedi", error);
      return { error: "Giriş e-postası şu an gönderilemedi. Birkaç dakika sonra tekrar deneyin." };
    }
  }
  return { sent: true };
}

/**
 * Bağlantıdaki token, sayfadaki düğmeye basılınca (POST) kullanılır; e-posta
 * güvenlik tarayıcılarının bağlantıyı önceden açması token'ı harcamaz.
 */
export async function verifyMemberLogin(formData: FormData): Promise<void> {
  const token = String(formData.get("token") ?? "");
  const session = token ? await exchangeMemberLoginToken(getDb(), token) : null;
  if (!session) redirect("/giris?hata=gecersiz");
  await startMemberSession(session.sessionToken, session.expiresAt);
  redirect("/hesabim");
}

export async function memberLogout(): Promise<void> {
  await endMemberSession();
  redirect("/");
}

/** Giriş yapmış kişi abone olur ya da tercihlerini kaydeder. */
export async function saveMembershipAction(formData: FormData): Promise<void> {
  const member = await getCurrentMember();
  if (!member) redirect("/giris");
  if (member.status !== "active" && formData.get("consent") !== "on") {
    redirect("/hesabim?durum=onay-gerekli");
  }
  await activateMembership(getDb(), member.id, await readPreferences(formData), await clientIp());
  redirect(`/hesabim?durum=${member.status === "active" ? "kaydedildi" : "abone-oldu"}`);
}

export async function cancelMembershipAction(): Promise<void> {
  const member = await getCurrentMember();
  if (!member) redirect("/giris");
  await cancelMembership(getDb(), member.id);
  redirect("/hesabim?durum=ayrildi");
}

/**
 * Onay ve çıkış bağlantıları sayfadaki düğmeyle (POST) tamamlanır; e-posta
 * güvenlik tarayıcılarının bağlantıyı önceden açması işlemi tetiklemez.
 */
export async function confirmAction(formData: FormData): Promise<void> {
  const token = String(formData.get("token") ?? "");
  const confirmed = token ? await confirmSubscription(getDb(), token) : null;
  redirect(`/abonelik/onay?durum=${confirmed ? "tamam" : "gecersiz"}`);
}

export async function unsubscribeAction(formData: FormData): Promise<void> {
  const token = String(formData.get("token") ?? "");
  const done = token ? await unsubscribe(getDb(), token) : null;
  redirect(`/abonelik/cik?durum=${done ? "tamam" : "gecersiz"}`);
}

export async function preferencesAction(formData: FormData): Promise<void> {
  const token = String(formData.get("token") ?? "");
  const done = token
    ? await updatePreferences(getDb(), token, await readPreferences(formData))
    : false;
  const params = new URLSearchParams({ token, durum: done ? "kaydedildi" : "gecersiz" });
  redirect(`/abonelik/tercihler?${params.toString()}`);
}
