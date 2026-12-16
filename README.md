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

## Komutlar

| Komut                                        | Açıklama                                                          |
| -------------------------------------------- | ----------------------------------------------------------------- |
| `pnpm lint` / `pnpm typecheck` / `pnpm test` | Tüm paketlerde kontrol (veritabanı testleri `DATABASE_URL` ister) |
| `pnpm build`                                 | Web uygulamasını derler                                           |
| `pnpm db:generate`                           | Şema değişikliğinden yeni migration üretir                        |
| `pnpm db:studio`                             | Veritabanını tarayıcıda gezmek için Drizzle Studio                |

## Fazlar

1. Veritabanı ve proje iskeleti (bu sürüm)
2. Haber toplayıcı ve AI özetleme worker'ı
3. Admin onay ve bülten oluşturma paneli
4. Web sitesi ve abonelik akışı
5. E-posta gönderim motoru ve otomasyon
