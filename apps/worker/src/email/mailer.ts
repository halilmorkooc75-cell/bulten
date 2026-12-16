import { Resend } from "resend";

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
  /** En çok 100 e-posta. Dönen kimlikler gönderilenlerle aynı sırada. */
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
