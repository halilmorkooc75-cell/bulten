import "server-only";
import { Resend } from "resend";
import { parseEnv } from "@bulten/config/env";

/**
 * Admin giriş bağlantısını gönderir. RESEND_API_KEY ve EMAIL_FROM tanımlı
 * değilse (yerel geliştirme) bağlantı sunucu konsoluna yazılır.
 */
export async function sendLoginLink(to: string, link: string): Promise<void> {
  const { RESEND_API_KEY, EMAIL_FROM } = parseEnv(["RESEND_API_KEY", "EMAIL_FROM"]);

  if (!RESEND_API_KEY || !EMAIL_FROM) {
    console.log(`[admin] e-posta servisi ayarlı değil, giriş bağlantısı (${to}): ${link}`);
    return;
  }

  const { error } = await new Resend(RESEND_API_KEY).emails.send({
    from: EMAIL_FROM,
    to,
    subject: "Bülten admin paneline giriş",
    text: `Admin paneline giriş yapmak için bu bağlantıyı açın (15 dakika geçerli):\n\n${link}\n\nBu isteği siz yapmadıysanız bu e-postayı yok sayabilirsiniz.`,
  });
  if (error) throw new Error(`Giriş e-postası gönderilemedi: ${error.message}`);
}
