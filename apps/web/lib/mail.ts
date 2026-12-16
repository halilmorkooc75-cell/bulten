import "server-only";
import { Resend } from "resend";
import { brand } from "@bulten/email-templates";
import { parseEnv } from "@bulten/config/env";

interface Mail {
  to: string;
  subject: string;
  text: string;
  /** Konsola yazılırken hangi akıştan geldiği. */
  tag: string;
  link: string;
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
  await send({
    to,
    link,
    tag: "abonelik",
    subject: `${brand.name} aboneliğinizi onaylayın`,
    text: [
      `Merhaba,`,
      ``,
      `${brand.name} haftalık yapay zekâ bültenine abone olmak için bu bağlantıyı açıp aboneliğinizi onaylayın (48 saat geçerli):`,
      ``,
      link,
      ``,
      `Bu isteği siz yapmadıysanız hiçbir şey yapmanız gerekmez; onaylamadığınız sürece size bülten gönderilmez.`,
    ].join("\n"),
  });
}
