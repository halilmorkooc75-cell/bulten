import "server-only";
import nodemailer from "nodemailer";
import { Resend } from "resend";
import { emailTransport, type EmailTransport } from "@bulten/config/email";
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

const EMAIL_KEYS = [
  "GMAIL_USER",
  "GMAIL_APP_PASSWORD",
  "RESEND_API_KEY",
  "EMAIL_FROM",
  "EMAIL_REPLY_TO",
] as const;

function transport(): EmailTransport | null {
  return emailTransport(parseEnv([...EMAIL_KEYS]));
}

/** E-posta servisi (Gmail ya da Resend) ayarlı mı. */
export function emailEnabled(): boolean {
  return transport() !== null;
}

/**
 * Abonelik formu açık mı. Canlıda yalnız e-posta servisi herkese gönderebiliyorsa;
 * yerel geliştirmede her zaman (onay bağlantısı konsola yazılır).
 */
export function subscriptionsOpen(): boolean {
  if (process.env.NODE_ENV !== "production") return true;
  const current = transport();
  return current !== null && !usesResendTestSender(current);
}

/**
 * Resend'in alan adı gerektirmeyen test göndereni (onboarding@resend.dev) yalnız
 * Resend hesabının sahibine mail atabilir. Bu durumda admin giriş maili çalışır
 * ama abonelere onay maili gidemeyeceği için abonelik kapalı kalır.
 */
function usesResendTestSender(current: EmailTransport): boolean {
  return current.kind === "resend" && /@resend\.dev>?\s*$/i.test(current.from);
}

/**
 * İşlemsel e-posta gönderir: Gmail tanımlıysa onunla, değilse Resend ile. İkisi de
 * yoksa (yerel geliştirme) e-posta yerine bağlantı sunucu konsoluna yazılır.
 */
async function send(mail: Mail): Promise<void> {
  const current = transport();
  if (!current) {
    console.log(`[${mail.tag}] e-posta servisi ayarlı değil, bağlantı (${mail.to}): ${mail.link}`);
    return;
  }

  if (current.kind === "gmail") {
    await nodemailer
      .createTransport({
        host: "smtp.gmail.com",
        port: 465,
        secure: true,
        auth: { user: current.user, pass: current.appPassword },
      })
      .sendMail({
        from: current.from,
        replyTo: current.replyTo,
        to: mail.to,
        subject: mail.subject,
        text: mail.text,
        ...(mail.html ? { html: mail.html } : {}),
      });
    return;
  }

  const { error } = await new Resend(current.apiKey).emails.send({
    from: current.from,
    replyTo: current.replyTo,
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

export async function sendMemberVerification(to: string, link: string): Promise<void> {
  await send({
    to,
    link,
    tag: "uye-kayit",
    subject: `${brand.name} hesabınızı doğrulayın`,
    text: `${brand.name} hesabınızı açmak için bu bağlantıyı açın (1 saat geçerli):\n\n${link}\n\nSonra e-posta adresiniz ve şifrenizle giriş yapıp hangi haberleri almak istediğinizi seçebilirsiniz.\n\nBu isteği siz yapmadıysanız bu e-postayı yok sayabilirsiniz; hesap açılmaz.`,
  });
}

export async function sendPasswordReset(to: string, link: string): Promise<void> {
  await send({
    to,
    link,
    tag: "uye-sifre",
    subject: `${brand.name} şifre belirleme`,
    text: `${brand.name} hesabınız için yeni şifre belirlemek üzere bu bağlantıyı açın (1 saat geçerli):\n\n${link}\n\nBu isteği siz yapmadıysanız bu e-postayı yok sayabilirsiniz; şifreniz değişmez.`,
  });
}

/** Yeni haber şikayeti: yöneticilere kısa bilgi ve panel bağlantısı. */
export async function sendReportNotice(
  to: string,
  notice: { storyTitle: string; storyUrl: string; reason: string; note: string | null },
  panelLink: string,
): Promise<void> {
  const lines = [
    `Bir ziyaretçi bu haberi şikayet etti:`,
    ``,
    notice.storyTitle,
    notice.storyUrl,
    ``,
    `Neden: ${notice.reason}`,
    ...(notice.note ? [`Açıklama: ${notice.note}`] : []),
    ``,
    `İncelemek, haberi yayından kaldırmak ya da şikayeti kapatmak için:`,
    panelLink,
    ``,
    `Aynı habere gelen sonraki şikayetler için ayrı e-posta gönderilmez; hepsi panelde görünür.`,
  ];
  await send({
    to,
    link: panelLink,
    tag: "sikayet",
    subject: `Şikayet: ${notice.storyTitle}`.slice(0, 150),
    text: lines.join("\n"),
  });
}
