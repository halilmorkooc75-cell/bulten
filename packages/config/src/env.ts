import { z } from "zod";

/**
 * Ortam değişkenleri tek yerde tanımlanır. Her uygulama yalnızca ihtiyaç
 * duyduğu alanları seçer; eksik ya da hatalı bir değer, uygulama açılırken
 * anlaşılır bir hata ile durdurur.
 */
const fields = {
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  REDIS_URL: z.url({ protocol: /^rediss?$/ }),
  SITE_URL: z.url().default("http://localhost:3000"),
  ANTHROPIC_API_KEY: z.string().min(1).optional(),
  /** Özet ve etiketleme için kullanılan Claude modeli. */
  SUMMARY_MODEL: z.string().min(1).default("claude-haiku-5-5"),
  /** Bülten giriş yazısı taslağı için kullanılan Claude modeli. */
  INTRO_MODEL: z.string().min(1).default("claude-sonnet-5-5"),
  /** Günlük LLM harcama tavanı (USD); aşılınca özetleme ertesi güne kadar durur. */
  LLM_DAILY_BUDGET_USD: z.coerce.number().positive().default(2),
  /**
   * Özetlenen haberler editör onayı beklemeden sitede yayınlansın mı (varsayılan: evet).
   * "false" verilirse özetler panelde onay bekler.
   */
  AUTO_PUBLISH: z
    .enum(["true", "false", "1", "0"])
    .default("true")
    .transform((value) => value === "true" || value === "1"),
  /** Kaynakların kaç dakikada bir taranacağı. */
  FETCH_INTERVAL_MINUTES: z.coerce.number().int().min(5).default(30),
  /** Google Gemini anahtarı (ücretsiz katman). Tanımlıysa özetler Claude yerine Gemini ile yapılır. */
  GEMINI_API_KEY: z.string().min(1).optional(),
  /** Haber özetleri için Gemini modeli. */
  GEMINI_MODEL: z.string().min(1).default("gemini-3.5-flash-lite"),
  /** Bülten giriş yazısı için Gemini modeli. */
  GEMINI_INTRO_MODEL: z.string().min(1).default("gemini-3.8-flash"),
  /**
   * Şirket sayfasındaki "Yapay zekâya sor" kutusu için Google Arama destekli
   * Gemini modelleri, virgülle ayrılmış (ilki yoğunsa sıradaki denenir).
   * Google Arama desteği yoksa aynı modeller aramasız denenir (yanıtta uyarı gösterilir).
   * 2.5 modelleri yeni hesaplara kapatıldı (2026-12).
   */
  GEMINI_SEARCH_MODELS: z.string().min(1).default("gemini-3.5-flash-lite,gemini-3.8-flash"),
  /**
   * Gmail ile gönderim (alan adı gerekmez, günde ~500 e-posta). Tanımlıysa e-postalar
   * Resend yerine bu hesabın SMTP sunucusundan, uygulama şifresiyle gönderilir.
   */
  GMAIL_USER: z.email().optional(),
  /** Google hesabında oluşturulan 16 harflik uygulama şifresi (boşluklar önemsiz). */
  GMAIL_APP_PASSWORD: z
    .string()
    .transform((value) => value.replace(/\s+/g, ""))
    .pipe(z.string().min(1))
    .optional(),
  RESEND_API_KEY: z.string().min(1).optional(),
  /** Giden e-postaların gönderen adresi, ör. "Bülten <bulten@ornek.com>". */
  EMAIL_FROM: z.string().min(3).optional(),
  /** Okuyucu yanıtlarının gideceği adres (isteğe bağlı). */
  EMAIL_REPLY_TO: z.email().optional(),
  /** Resend webhook imza anahtarı ("whsec_..."); teslim/açılma/şikâyet olayları için. */
  RESEND_WEBHOOK_SECRET: z.string().startsWith("whsec_").optional(),
} as const;

type Fields = typeof fields;
type Key = keyof Fields;

/**
 * Servis panellerinin "kopyala" düğmesi bazen satırın tamamını verir
 * (ör. REDIS_URL="rediss://..."). Değer kendi adıyla başlıyorsa yalnızca
 * tırnak içindeki kısım alınır; baştaki/sondaki boşluklar atılır.
 */
function unwrap(key: string, value: string): string {
  let v = value.trim();
  if (v.startsWith(`${key}=`)) v = v.slice(key.length + 1).trim();
  const quoted = /^(["'])(.*)\1$/.exec(v);
  return quoted ? quoted[2]! : v;
}

export function parseEnv<K extends Key>(
  keys: readonly K[],
  source: Record<string, string | undefined> = process.env,
): z.infer<z.ZodObject<Pick<Fields, K>>> {
  const shape = Object.fromEntries(keys.map((key) => [key, fields[key]])) as Pick<Fields, K>;
  // Boş bırakılmış değişken (ör. tanımlanmamış bir GitHub secret'ı "" gelir) tanımsız sayılır.
  const cleaned = Object.fromEntries(
    Object.entries(source)
      .filter(
        (entry): entry is [string, string] => entry[1] !== undefined && entry[1].trim() !== "",
      )
      .map(([key, value]) => [key, unwrap(key, value)]),
  );
  const result = z.object(shape).safeParse(cleaned);
  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(`Geçersiz ortam değişkenleri:\n${problems}`);
  }
  return result.data;
}
