# Bülten

Yapay zekâ dünyasındaki gelişmeleri otomatik toplayan, özetleyen, web sitesinde yayınlayan ve abonelere haftalık e-posta bülteni olarak gönderen platform.

Mimari ve faz planı: [AI bülten platformu: mimari ve uygulama planı](https://claude.ai/artifact/JWQNEYK67t8gRVoMU4By37)

## Yapı

| Klasör                     | Ne yapar                                                                            |
| -------------------------- | ----------------------------------------------------------------------------------- |
| `apps/web`                 | Next.js web sitesi ve `/admin` paneli                                               |
| `apps/worker`              | Arka plan işleyici: toplama, tekilleştirme, AI özetleme, e-posta gönderimi (BullMQ) |
| `packages/database`        | Drizzle şeması, migration'lar, seed (kaynak listesi ve kategoriler)                 |
| `packages/email-templates` | E-posta şablonları ve ortak marka sabitleri                                         |
| `packages/config`          | Ortak TypeScript ayarları ve ortam değişkeni doğrulaması                            |

## Yerelde çalıştırma

Gerekenler: Node.js 22+, pnpm 10, Docker.

```bash
pnpm install
cp .env.example .env
docker compose up -d        # Postgres (pgvector ile) + Redis
pnpm db:migrate
pnpm db:seed
pnpm dev                    # web: http://localhost:3000, worker arka planda
```

Sağlık kontrolü: `curl http://localhost:3000/api/health`

### Haber toplama ve özetleme

Worker açılınca tüm aktif kaynakları 30 dakikada bir tarar (`FETCH_INTERVAL_MINUTES`). Son 7 günden eski kayıtlar alınmaz. Aynı URL'yi ya da çok benzer başlığı taşıyan kayıtlar tek bir hikâyede toplanır ve her hikâyeye 0-100 arası bir önem puanı verilir.

Yeni hikâyeler 10 dakika bekledikten sonra (diğer kaynaklar da aynı haberi getirebilsin diye) Claude ile özetlenir: Türkçe başlık, "Ne oldu?", "Neden önemli?", kategoriler ve 1-5 arası önem notu. Bunun için kök `.env` dosyasına `ANTHROPIC_API_KEY` ekleyin; anahtar yoksa haberler toplanır ama özetlenmez.

Her çağrının token ve maliyeti `llm_usage` tablosuna yazılır. Günlük harcama `LLM_DAILY_BUDGET_USD` (varsayılan 2 dolar) tavanına ulaşınca kalan hikâyeler ertesi güne ertelenir.

Veritabanı testleri `DATABASE_URL` içindeki veritabanına test verisi yazar; yerelde ayrı bir test veritabanı kullanmanız önerilir.

## Komutlar

| Komut                                        | Açıklama                                                          |
| -------------------------------------------- | ----------------------------------------------------------------- |
| `pnpm lint` / `pnpm typecheck` / `pnpm test` | Tüm paketlerde kontrol (veritabanı testleri `DATABASE_URL` ister) |
| `pnpm build`                                 | Web uygulamasını derler                                           |
| `pnpm db:generate`                           | Şema değişikliğinden yeni migration üretir                        |
| `pnpm db:studio`                             | Veritabanını tarayıcıda gezmek için Drizzle Studio                |

## Fazlar

1. Veritabanı ve proje iskeleti
2. Haber toplayıcı ve AI özetleme worker'ı (bu sürüm)
3. Admin onay ve bülten oluşturma paneli
4. Web sitesi ve abonelik akışı
5. E-posta gönderim motoru ve otomasyon
