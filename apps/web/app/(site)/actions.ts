"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { sendSubscriptionConfirmation, subscriptionsOpen } from "@/lib/mail";
import { clientIp, siteUrl } from "@/lib/site/request";
import { confirmSubscription, normalizeEmail, subscribe, unsubscribe } from "@/lib/subscribers";

export interface SubscribeState {
  sent?: boolean;
  error?: string;
}

const emailSchema = z.email();

export async function subscribeAction(
  _prev: SubscribeState,
  formData: FormData,
): Promise<SubscribeState> {
  // Botlar için gizli alan: insanlar görmez, doldurulmuşsa sessizce başarılı say.
  if (String(formData.get("website") ?? "")) return { sent: true };

  if (!subscriptionsOpen()) {
    return { error: "E-posta bülteni henüz başlamadı. Lütfen daha sonra tekrar deneyin." };
  }

  const email = emailSchema.safeParse(normalizeEmail(String(formData.get("email") ?? "")));
  if (!email.success) return { error: "Geçerli bir e-posta adresi girin." };
  if (formData.get("consent") !== "on") {
    return { error: "Devam etmek için aydınlatma metnini okuduğunuzu onaylayın." };
  }

  const result = await subscribe(getDb(), {
    email: email.data,
    ip: await clientIp(),
    source: String(formData.get("source") ?? "web").slice(0, 40),
  });
  if (result.action === "send_confirmation") {
    await sendSubscriptionConfirmation(
      email.data,
      siteUrl("/abonelik/onay", { token: result.confirmToken }),
    );
  }
  // Adres zaten kayıtlı olsa da aynı cevap: kimin abone olduğu dışarıdan anlaşılmasın.
  return { sent: true };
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
