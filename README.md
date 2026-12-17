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

### Editör paneli (`/admin`)

Panel şifresiz çalışır: editör adresini girer, e-postasına 15 dakika geçerli tek kullanımlık bir giriş bağlantısı gelir. Önce kendinizi editör olarak ekleyin:

```bash
pnpm admin:add siz@ornek.com "Adınız"
```

`RESEND_API_KEY` ve `EMAIL_FROM` tanımlı değilse bağlantı e-postayla gönderilmez, web sunucusunun konsoluna yazılır; yerel geliştirmede bu yeterlidir.

- **Gelen kutusu:** Özetlenmiş hikâyeler önem puanına göre sıralanır. Kartı düzenleyebilir, tek tek ya da toplu onaylayıp reddedebilirsiniz. Puanı 20'nin altındakiler varsayılan olarak gizlenir.
- **Haber ekle:** Kaynakların kaçırdığı bir haberi elle ekler; doğrudan onaylı başlar.
- **Bültenler:** Yeni bir sayı açın, onaylı haberleri ekleyip sıralayın, başlık ve gönderim zamanını girin. Giriş yazısını boş bırakırsanız "Giriş yazısını Claude yazsın" düğmesi worker üzerinden Sonnet 5.5 ile bir taslak hazırlar (`INTRO_MODEL`); editör kaydetmeden önce düzenleyebilir.

### Web sitesi ve abonelik

- `/` günün onaylı haberleri (Türkiye saatine göre günlere ayrılmış), `/kategori/<slug>` kategori sayfaları, `/haber/<slug>` haber sayfası (OpenGraph ve NewsArticle verisiyle), `/bultenler` gönderilmiş bülten arşivi, `/ara` Türkçe tam metin arama.
- `/rss.xml`, `/sitemap.xml` ve `/robots.txt` otomatik üretilir; adresler `SITE_URL`'den gelir.
- Abonelik çift onaylıdır: form KVKK aydınlatma metni onayı ister, kayıt "beklemede" başlar, e-postadaki 48 saat geçerli bağlantıyla etkinleşir. Rıza zamanı ve IP'si saklanır. Alan adı olmadan bütün e-postalar (giriş, abonelik onayı, bülten, anlık haber) bu işe ayrılmış bir Gmail hesabından gönderilebilir: Vercel'e ve GitHub secret'larına `GMAIL_USER` ve `GMAIL_APP_PASSWORD` (Google hesabında 2 adımlı doğrulama açıp oluşturulan uygulama şifresi) verin. Gmail tanımlıysa Resend'den önce gelir, abonelik formu açılır; günlük sınır ~500 e-postadır ve teslim/şikâyet olayları (webhook) gelmez. `EMAIL_FROM` verilirse yalnız görünen adı kullanılır. Alan adı yokken yalnız Vercel'e `RESEND_API_KEY` ve `EMAIL_FROM="Bülten <onboarding@resend.dev>"` verilirse admin giriş maili Resend hesabı sahibinin adresine gelir; abonelik formu ise alan adı doğrulanana kadar kapalı kalır. E-posta servisi ayarlı değilse canlıda form yerine "çok yakında" notu görünür; yerel geliştirmede form açıktır ve onay bağlantısı web sunucusunun konsoluna yazılır.
- Abone formda **haftalık bülten** ya da **anlık haberler** seçer. Anlık seçerse "chatgpt, claude" gibi anahtar kelimeler ve/veya kategoriler girer; worker her çalışmada yeni yayınlanan ve bu filtreye uyan haberleri tek bir e-postada gönderir (filtre boşsa bütün haberler). Kelime başlık ve özetlerde, kelime başından aranır; büyük/küçük harf ve Türkçe karakter farkı gözetilmez. Her haber bir aboneye bir kez gider (`instant_deliveries`). Abone her e-postadaki "Tercihleri değiştir" bağlantısıyla (`/abonelik/tercihler?token=...`) seçimini değiştirebilir.
- Abonelikten çıkış: `/abonelik/cik?token=...` sayfası ve bülten e-postalarının `List-Unsubscribe` başlığı için tek tıkla çıkış adresi `POST /api/abonelik/cik?token=...` (Faz 5'te kullanılacak).
- `/gizlilik` sayfasındaki aydınlatma metni bir **taslaktır**: yayına almadan önce veri sorumlusu bilgilerini doldurup bir hukukçuya kontrol ettirin.

### Bülten gönderimi

1. **Resend'i ayarlayın:** Resend'de alan adınızı doğrulayın (SPF/DKIM kayıtları), `.env`'e `RESEND_API_KEY` ve `EMAIL_FROM` ekleyin. İsterseniz okur yanıtları için `EMAIL_REPLY_TO`.
2. **Webhook:** Resend > Webhooks'ta adres olarak `<SITE_URL>/api/webhooks/resend` girin, `email.*` olaylarını seçin ve imza anahtarını `RESEND_WEBHOOK_SECRET` olarak ekleyin. Teslim, açılma, tıklama, geri dönme ve şikâyetler bülten istatistiklerine yazılır. Kalıcı geri dönen ya da spam şikâyeti yapan adreslere bir daha gönderilmez.
3. **Gönderim:** Admin panelinde bülteni hazırlayıp "Test e-postası gönder" ile kendinize bir kopya yollayın. Sonra kayıtlı zamana zamanlayın ya da "Şimdi gönder"i kullanın. Worker her dakika zamanı gelen bültenleri alır.

Worker gönderime başlarken o anki aktif aboneleri `issue_deliveries` tablosuna yazar ve 100'erli gruplar hâlinde Resend'in toplu gönderim API'siyle gönderir. Her grup sabit bir idempotency anahtarı taşır. Gönderim yarıda kesilirse iş yeniden denenir ve gönderilmiş alıcılar atlanır, yani kimseye iki kez gitmez. Her e-postada aboneye özel çıkış bağlantısı ve Gmail/Outlook'un "Aboneliği iptal et" düğmesi için `List-Unsubscribe` başlıkları vardır.

`RESEND_API_KEY` ya da `EMAIL_FROM` yoksa worker geliştirme ortamında bültenleri göndermez, alıcıları konsola yazar. Üretimde (`NODE_ENV=production`) bu ayarlar olmadan worker açılmaz.

Veritabanı testleri `DATABASE_URL` içindeki veritabanına test verisi yazar; yerelde ayrı bir test veritabanı kullanmanız önerilir.

## Canlıya alma (ücretsiz kurulum)

Platform tamamen ücretsiz katmanlarla çalışacak şekilde ayarlıdır:

| Parça                  | Servis                         | Ücretsiz sınır (Aralık 2026)                     |
| ---------------------- | ------------------------------ | ------------------------------------------------ |
| Web sitesi ve `/admin` | Vercel (Hobby)                 | Ticari olmayan kullanım                          |
| Veritabanı             | Neon (Free)                    | 1 GB depolama; `vector` ve `pg_trgm` eklentileri |
| Kuyruk                 | Upstash Redis (Free)           | Ayda 500 bin komut                               |
| Worker                 | GitHub Actions, iki saatte bir | Özel repoda ayda 2.000 dakika                    |
| Haber özetleri         | Google Gemini (ücretsiz)       | Günlük istek sınırı; özetler 15'erli gruplanır   |
| Bülten e-postası       | Resend (Free)                  | Günde 100, ayda 3.000 e-posta; alan adı gerekir  |

Worker sürekli açık bir sunucu yerine `.github/workflows/worker.yml` ile iki saatte bir `pnpm worker:once` olarak çalışır: kaynakları tarar, en fazla 45 hikâyeyi özetler, panelden istenen işleri (Gemini giriş taslağı, test e-postası) yapar ve zamanı gelen bültenleri gönderir. Bu yüzden paneldeki "Giriş yazısını yazsın" ve "Test e-postası gönder" düğmelerinin sonucu bir sonraki çalışmada (en geç iki saat) gelir. Beklemek istemezseniz GitHub'da Actions → Worker → "Run workflow" ile hemen çalıştırabilirsiniz. Her çalışma başında `pnpm db:release` veritabanını günceller, kaynak listesini tamamlar ve `ADMIN_EMAIL` adresini editör olarak ekler.

**GitHub > Settings > Secrets and variables > Actions** altına eklenecek secret'lar:

| Ad                                                   | Değer                                                      |
| ---------------------------------------------------- | ---------------------------------------------------------- |
| `DATABASE_URL`                                       | Neon bağlantı adresi (`postgresql://...?sslmode=require`)  |
| `REDIS_URL`                                          | Upstash adresi (`rediss://default:...@...upstash.io:6379`) |
| `SITE_URL`                                           | Vercel adresi, ör. `https://bulten.vercel.app`             |
| `ADMIN_EMAIL`                                        | Panele girecek e-posta adresiniz                           |
| `GEMINI_API_KEY`                                     | Google AI Studio'dan alınan anahtar                        |
| `RESEND_API_KEY`, `EMAIL_FROM` (ve `EMAIL_REPLY_TO`) | Alan adı doğrulandıktan sonra; boşsa bülten gönderilmez    |

Vercel'de proje kök klasörü `apps/web` seçilir; ortam değişkenleri `DATABASE_URL`, `REDIS_URL`, `SITE_URL` ve e-posta için `RESEND_API_KEY`, `EMAIL_FROM`, `RESEND_WEBHOOK_SECRET`.

`GEMINI_API_KEY` yoksa ve `ANTHROPIC_API_KEY` varsa özetler Claude ile yapılır. Gemini modelleri `GEMINI_MODEL` (varsayılan `gemini-3.5-flash-lite`) ve `GEMINI_INTRO_MODEL` (varsayılan `gemini-3.8-flash`) ile, çalışma başına özet sayısı `MAX_SUMMARIES_PER_RUN` ve grup boyutu `SUMMARY_BATCH_SIZE` ile değiştirilebilir. Gemini ücretsiz katmanda maliyet 0 olarak kaydedilir.

Özetlenen haberler varsayılan olarak editör onayı beklemeden sitede yayınlanır (`AUTO_PUBLISH=true`). Editör istemediği haberi panelden reddederek siteden kaldırabilir. Onaylı akışa dönmek için GitHub'da Settings → Secrets and variables → Actions → Variables altında `AUTO_PUBLISH=false` verin.

## Komutlar

| Komut                                        | Açıklama                                                             |
| -------------------------------------------- | -------------------------------------------------------------------- |
| `pnpm lint` / `pnpm typecheck` / `pnpm test` | Tüm paketlerde kontrol (veritabanı testleri `DATABASE_URL` ister)    |
| `pnpm build`                                 | Web uygulamasını derler                                              |
| `pnpm db:release`                            | Canlı veritabanını günceller (migration + seed + `ADMIN_EMAIL`)      |
| `pnpm worker:once`                           | Worker'ı tek sefer çalıştırır (ücretsiz kurulumda zamanlanmış görev) |
| `pnpm db:generate`                           | Şema değişikliğinden yeni migration üretir                           |
| `pnpm db:studio`                             | Veritabanını tarayıcıda gezmek için Drizzle Studio                   |
| `pnpm admin:add <e-posta> ["Ad"]`            | Admin paneline giriş yapabilecek bir editör ekler                    |

## Fazlar

1. Veritabanı ve proje iskeleti
2. Haber toplayıcı ve AI özetleme worker'ı
3. Admin onay ve bülten oluşturma paneli
4. Web sitesi ve abonelik akışı
5. E-posta gönderim motoru ve otomasyon (bu sürüm)
