import nodemailer, { type Transporter } from "nodemailer";
import { Resend } from "resend";
import type { EmailTransport } from "@bulten/config/email";

export interface OutgoingEmail {
  to: string;
  subject: string;
  html: string;
  text: string;
  headers: Record<string, string>;
  tags: { name: string; value: string }[];
}

/** Tekrar denense de düzelmeyecek hata (ör. geçersiz adres): batch "başarısız" işaretlenir. */
export class PermanentSendError extends Error {}

export interface Mailer {
  /**
   * Bir çağrıda gönderilecek en fazla e-posta (varsayılan 100). Toplu API'si
   * olmayan servislerde 1: her e-posta ayrı kaydedilir, hata olursa gönderilmiş
   * olan bir daha gitmez.
   */
  readonly maxBatchSize?: number;
  /** En çok maxBatchSize e-posta. Dönen kimlikler gönderilenlerle aynı sırada. */
  sendBatch(emails: OutgoingEmail[], idempotencyKey: string): Promise<string[]>;
}

const PERMANENT_ERRORS = new Set([
  "validation_error",
  "invalid_parameter",
  "missing_required_field",
  "invalid_from_address",
]);

export class ResendMailer implements Mailer {
  private readonly resend: Resend;

  constructor(
    apiKey: string,
    private readonly from: string,
    private readonly replyTo?: string,
  ) {
    this.resend = new Resend(apiKey);
  }

  async sendBatch(emails: OutgoingEmail[], idempotencyKey: string): Promise<string[]> {
    const { data, error } = await this.resend.batch.send(
      emails.map((email) => ({ from: this.from, replyTo: this.replyTo, ...email })),
      { idempotencyKey },
    );
    if (error) {
      const message = `Resend: ${error.name}: ${error.message}`;
      // Kota, hız sınırı ve sunucu hataları geçicidir; iş yeniden denenir.
      if (PERMANENT_ERRORS.has(error.name)) throw new PermanentSendError(message);
      throw new Error(message);
    }
    return data.data.map((item) => item.id);
  }
}

/**
 * Gmail SMTP ile gönderim (uygulama şifresi). Gmail toplu gönderim API'si sunmaz;
 * e-postalar tek bağlantı üzerinden sırayla gider. Günlük sınır (~500) dolunca Gmail
 * geçici hata verir ve iş sonraki çalışmada yeniden denenir.
 */
export class GmailMailer implements Mailer {
  readonly maxBatchSize = 1;
  private readonly transporter: Transporter;

  constructor(
    user: string,
    appPassword: string,
    private readonly from: string,
    private readonly replyTo?: string,
  ) {
    this.transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      pool: true,
      maxConnections: 1,
      auth: { user, pass: appPassword },
    });
  }

  async sendBatch(emails: OutgoingEmail[]): Promise<string[]> {
    const ids: string[] = [];
    for (const email of emails) {
      try {
        const info = await this.transporter.sendMail({
          from: this.from,
          replyTo: this.replyTo,
          to: email.to,
          subject: email.subject,
          html: email.html,
          text: email.text,
          headers: email.headers,
        });
        ids.push(info.messageId);
      } catch (error) {
        const code = (error as { responseCode?: number }).responseCode;
        const message = `Gmail: ${(error as Error).message}`;
        // 553/501: adres geçersiz. Diğerleri (kota 550 5.4.5, 421, ağ) geçicidir.
        if (code === 553 || code === 501) throw new PermanentSendError(message, { cause: error });
        throw new Error(message, { cause: error });
      }
    }
    return ids;
  }
}

export function createMailer(transport: EmailTransport | null): Mailer | null {
  if (!transport) return null;
  return transport.kind === "gmail"
    ? new GmailMailer(transport.user, transport.appPassword, transport.from, transport.replyTo)
    : new ResendMailer(transport.apiKey, transport.from, transport.replyTo);
}

/** Yerel geliştirme: e-posta gönderilmez, yalnızca konsola özet yazılır. */
export class LogMailer implements Mailer {
  async sendBatch(emails: OutgoingEmail[], idempotencyKey: string): Promise<string[]> {
    console.log(
      `[mailer] RESEND_API_KEY yok, ${emails.length} e-posta gönderilmiş sayıldı (${idempotencyKey}): ${emails
        .map((e) => e.to)
        .join(", ")}`,
    );
    return emails.map((_, i) => `log-${idempotencyKey}-${i}`);
  }
}
