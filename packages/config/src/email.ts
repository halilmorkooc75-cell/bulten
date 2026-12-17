/**
 * Hangi e-posta servisinin kullanılacağını ortam değişkenlerinden seçer.
 * Gmail tanımlıysa önce o, yoksa Resend; ikisi de yoksa null.
 */
export type EmailTransport =
  | { kind: "gmail"; user: string; appPassword: string; from: string; replyTo?: string }
  | { kind: "resend"; apiKey: string; from: string; replyTo?: string };

export interface EmailEnv {
  GMAIL_USER?: string;
  GMAIL_APP_PASSWORD?: string;
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
  EMAIL_REPLY_TO?: string;
}

export function emailTransport(env: EmailEnv): EmailTransport | null {
  if (env.GMAIL_USER && env.GMAIL_APP_PASSWORD) {
    // Gmail, gönderen adresini hesabın kendi adresine çevirir; yalnız görünen ad seçilebilir.
    const name = env.EMAIL_FROM?.match(/^\s*"?([^"<]+?)"?\s*</)?.[1] ?? "Bülten";
    return {
      kind: "gmail",
      user: env.GMAIL_USER,
      appPassword: env.GMAIL_APP_PASSWORD,
      from: `${name} <${env.GMAIL_USER}>`,
      replyTo: env.EMAIL_REPLY_TO,
    };
  }
  if (env.RESEND_API_KEY && env.EMAIL_FROM) {
    return {
      kind: "resend",
      apiKey: env.RESEND_API_KEY,
      from: env.EMAIL_FROM,
      replyTo: env.EMAIL_REPLY_TO,
    };
  }
  return null;
}
