import "server-only";
import { Resend } from "resend";
import { brand, renderConfirmSubscription } from "@bulten/email-templates";
import { parseEnv } from "@bulten/config/env";

interface Mail {
  to: string;
  subject: string;
  text: string;
  html?: string;
  /** Konsola yazılırken hangi akıştan geldiği. */
  tag: string;
  link: string;
}

/** E-posta servisi (Resend anahtarı ve gönderen adresi) ayarlı mı. */
export function emailEnabled(): boolean {
  const { RESEND_API_KEY, EMAIL_FROM } = parseEnv(["RESEND_API_KEY", "EMAIL_FROM"]);
  return Boolean(RESEND_API_KEY && EMAIL_FROM);
}

/**
 * Abonelik formu açık mı. Canlıda yalnız e-posta servisi ayarlıysa; yerel
 * geliştirmede her zaman (onay bağlantısı konsola yazılır).
 */
export function subscriptionsOpen(): boolean {
  if (process.env.NODE_ENV !== "production") return true;
  return emailEnabled() && !usesResendTestSender();
}

/**
 * Resend'in alan adı gerektirmeyen test göndereni (onboarding@resend.dev) yalnız
 * Resend hesabının sahibine mail atabilir. Bu durumda admin giriş maili çalışır
 * ama abonelere onay maili gidemeyeceği için abonelik kapalı kalır.
 */
function usesResendTestSender(): boolean {
  const { EMAIL_FROM } = parseEnv(["EMAIL_FROM"]);
  return /@resend\.dev>?\s*$/i.test(EMAIL_FROM ?? "");
}

/**
 * İşlemsel e-posta gönderir. RESEND_API_KEY ve EMAIL_FROM tanımlı değilse
 * (yerel geliştirme) e-posta yerine bağlantı sunucu konsoluna yazılır.
 */
async function send(mail: Mail): Promise<void> {
  const { RESEND_API_KEY, EMAIL_FROM } = parseEnv(["RESEND_API_KEY", "EMAIL_FROM"]);

  if (!RESEND_API_KEY || !EMAIL_FROM) {
    console.log(`[${mail.tag}] e-posta servisi ayarlı değil, bağlantı (${mail.to}): ${mail.link}`);
    return;
  }

  const { error } = await new Resend(RESEND_API_KEY).emails.send({
    from: EMAIL_FROM,
    to: mail.to,
    subject: mail.subject,
    text: mail.text,
    ...(mail.html ? { html: mail.html } : {}),
  });
  if (error) throw new Error(`E-posta gönderilemedi: ${error.message}`);
}

export async function sendLoginLink(to: string, link: string): Promise<void> {
  await send({
    to,
    link,
    tag: "admin",
    subject: `${brand.name} admin paneline giriş`,
    text: `Admin paneline giriş yapmak için bu bağlantıyı açın (15 dakika geçerli):\n\n${link}\n\nBu isteği siz yapmadıysanız bu e-postayı yok sayabilirsiniz.`,
  });
}

export async function sendSubscriptionConfirmation(to: string, link: string): Promise<void> {
  const { SITE_URL } = parseEnv(["SITE_URL"]);
  const email = await renderConfirmSubscription({ siteUrl: SITE_URL, confirmUrl: link });
  await send({ to, link, tag: "abonelik", ...email });
}
