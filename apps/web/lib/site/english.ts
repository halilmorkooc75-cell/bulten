const labels: Record<string, string> = {
  RSS: "RSS",
  LLM: "LLM",
  Kategoriler: "Categories",
  Sayfalar: "Pages",
  "Daha eski →": "Older →",
  "← Daha yeni": "← Newer",
  "Kaynak:": "Source:",
  kaynak: "sources",
  "Çok önemli · piyasaları etkileyebilir": "Major news · may move markets",
  Google: "Google",
  Alphabet: "Alphabet",
  GitHub: "GitHub",
  "Haberleri e-postayla almak için ücretsiz hesap açın, sonra konularınızı seçin.":
    "Create a free account to get news by email, then choose your topics.",
  "Görsel/Video AI": "Image/Video AI",
  "Açık Kaynak": "Open source",
  Araçlar: "Tools",
  Diğer: "Other",
  "· göster": "· show",
  "Yapay zekâ ile kısaca:": "AI summary:",
  "Yapay zekâ yorumu:": "AI commentary:",
  "Bu bölüm yapay zekâ tarafından otomatik yazılmıştır. Haber değil yorumdur; hata içerebilir ve yatırım tavsiyesi değildir.":
    "This AI-generated commentary may contain errors and is not investment advice.",
  Bölüm: "Section",
  "Bölüm okunuyor": "Reading section",
  "Okuma hızı": "Playback speed",
  "Haberlerde ve şirketlerde ara": "Search news and companies",
  "Koyu temaya geç": "Switch to dark mode",
  "Açık temaya geç": "Switch to light mode",
  "Aranacak kelimeler": "Search terms",
  "için haber bulunamadı": "— no stories found",
  "Sesli okuma önizlemesi": "Listening preview",
  "A · Bölüm düğmeleri": "A · Section buttons",
  "B · Metin seçimi": "B · Text selection",
  "C · İkisi birden": "C · Both",
  "ÖRNEK HABER": "SAMPLE STORY",
  "Seçilen metin": "Selected text",
  "Seçilen metin okunuyor": "Reading selected text",
  "Yeni modeller artık takvimde": "New models are now on the calendar",
  "Bir bölümü dinlemek için yanındaki hoparlöre dokunun.":
    "Tap the speaker next to a section to hear it.",
  "Bir cümleyi seçip “Seçileni dinle”ye basın.":
    "Select a sentence and press “Listen to selection”.",

  Haberler: "News",
  "Ana menü": "Main menu",
  "Tüm haberler": "All news",
  "Senin için": "For you",
  "5 dakikada bugün": "Today in 5 minutes",
  Hikâyeler: "Story threads",
  "En çok okunanlar": "Most read",
  "Bülten arşivi": "Newsletter archive",
  "Sesli bülten": "Audio briefing",
  "Şirketler ve borsa": "Companies & markets",
  "Hisse panosu": "Stock board",
  "AI endeksi": "AI index",
  Yatırımlar: "Funding rounds",
  Keşfet: "Explore",
  "Şirket seç": "Choose a company",
  "Seçimi kaldır": "Clear selection",
  "AI şirketleri": "AI companies",
  "AI tarihi": "AI history",
  Takvim: "Calendar",
  Sözlük: "Glossary",
  "Giriş yap": "Sign in",
  Hesabım: "My account",
  Abonesiniz: "Subscribed",
  "Haber ya da şirket ara": "Search news or companies",
  "Şirket önerileri": "Company suggestions",
  "KVKK aydınlatma metni": "Privacy notice",
  "Şirket sayfası": "Company page",
  Tümü: "All",
  "Tüm konular": "All topics",
  Şirketler: "Companies",
  Şifre: "Password",
  "E-posta": "Email",
  "E-posta adresi": "Email address",
  "Şifremi unuttum": "Forgot password",
  "Kayıt ol": "Sign up",
  Ara: "Search",
  Arama: "Search",
  İptal: "Cancel",
  Kapat: "Close",
  Kaydet: "Save",
  "Devam et": "Continue",
  Dinle: "Listen",
  "Tümünü dinle": "Listen to all",
  "Seçileni dinle": "Listen to selection",
  Duraklat: "Pause",
  Durdur: "Stop",
  Okunuyor: "Playing",
  Duraklatıldı: "Paused",
  "Ne oldu?": "What happened?",
  "Neden önemli?": "Why it matters",
  "Yapay zekâ görüşü": "AI perspective",
  Kaynak: "Source",
  "❚❚ Duraklat": "❚❚ Pause",
  "▶ Devam et": "▶ Resume",
  "Cihaz sesi": "Device voice",
  "Ses hazırlanıyor…": "Preparing voice…",
  Kaynaklar: "Sources",
  "Yapay zekâ dünyasında bu hafta neler oldu": "This week in AI",
  "Yapay zekâ dünyasındaki önemli gelişmeler, editör seçkisiyle her gün burada; haftanın özeti her hafta e-postanızda. Her haber için iki soru: Ne oldu? Neden önemli?":
    "Daily AI news selected by our editors, with a weekly recap in your inbox. Two questions for each story: What happened? Why does it matter?",
  "Henüz yayınlanmış haber yok. Yakında burada olacak.":
    "No stories have been published yet. Check back soon.",
  "Bu şirketle ilgili henüz yayınlanmış haber yok.": "No stories about this company yet.",
  "Açık moda geç": "Switch to light mode",
  "Koyu moda geç": "Switch to dark mode",
  "Yapay zekâ": "Artificial intelligence",
  Bülten: "Bülten",
  Robotik: "Robotics",
  Araştırma: "Research",
  Modeller: "Models",
  Ürünler: "Products",
  Altyapı: "Infrastructure",
  Güvenlik: "Security",
  Düzenleme: "Regulation",
  "İş dünyası": "Business",
};
const cache = new Map(Object.entries(labels));
let worker: Worker | undefined;
let queue = Promise.resolve();
let failed = false;
const pending = new Map<string, Promise<string>>();
function translatePart(text: string): Promise<string> {
  if (failed) return Promise.reject(new Error("Translation unavailable"));
  return new Promise((resolve, reject) => {
    const w = (worker ??= new Worker("/translate-worker.mjs", { type: "module" }));
    const fail = () => {
      clearTimeout(timer);
      failed = true;
      w.terminate();
      reject(new Error("Translation unavailable"));
    };
    const timer = setTimeout(fail, 180000);
    w.onerror = fail;
    w.onmessage = ({ data }) => {
      if (data?.progress) {
        window.dispatchEvent(new CustomEvent("model-progress", { detail: data.progress }));
        return;
      }
      if (!data) return fail();
      clearTimeout(timer);
      resolve(data);
    };
    w.postMessage(text);
  });
}
export function retryTranslation() {
  if (failed) {
    failed = false;
    worker = undefined;
  }
}
const months = "Ocak Şubat Mart Nisan Mayıs Haziran Temmuz Ağustos Eylül Ekim Kasım Aralık".split(
  " ",
);
const days = "Pazartesi Salı Çarşamba Perşembe Cuma Cumartesi Pazar".split(" ");
export function instantEnglish(key: string) {
  if (key.startsWith("Abonesiniz:")) return "Subscribed. Click to change your email preferences.";
  const known = cache.get(key);
  if (known) return known;
  const m = key.match(/^(\d{1,2}) (\S+) (\S+)(.*)$/u);
  if (!m) return;
  const month = months.indexOf(m[2]!);
  if (month < 0) return;
  const day = days.indexOf(m[3]!);
  const name =
    "January February March April May June July August September October November December".split(
      " ",
    )[month];
  if (day >= 0)
    return (
      "Monday Tuesday Wednesday Thursday Friday Saturday Sunday".split(" ")[day] +
      ", " +
      name +
      " " +
      m[1]
    );
  if (/^\d{4}$/.test(m[3]!)) return name + " " + m[1] + ", " + m[3] + m[4];
}
export function english(raw: string): Promise<string> {
  const key = raw.trim().replace(/\s+/g, " ");
  if (!/\p{L}/u.test(key) || /^https?:|^\S+@\S+$/.test(key)) return Promise.resolve(raw);
  const known = instantEnglish(key);
  if (known) return Promise.resolve(known);
  const task = pending.get(key);
  if (task) return task;
  const result = queue
    .then(async () => {
      if (typeof document !== "undefined" && document.documentElement.lang !== "en") return raw;
      const parts: string[] = [];
      let part = "";
      for (const word of key.split(" ")) {
        if (part.length + word.length > 340 && part) {
          parts.push(part);
          part = "";
        }
        part = part ? part + " " + word : word;
      }
      parts.push(part);
      const translated = [];
      for (const p of parts) translated.push(await translatePart(p));
      const value = translated.join(" ");
      cache.set(key, value);
      return value;
    })
    .finally(() => pending.delete(key));
  pending.set(key, result);
  queue = result.then(
    () => {},
    () => {},
  );
  return result;
}
