import { getDb } from "@/lib/db";
import { pageViewStats, topPages, type TopPage } from "@/lib/page-views";

export const metadata = { title: "Görüntülenme" };

const PAGE_NAMES: Record<string, string> = {
  "/": "Ana sayfa",
  "/bultenler": "Bülten arşivi",
  "/sirketler": "AI şirketleri",
  "/ai-tarihi": "AI tarihi",
  "/ara": "Arama",
  "/giris": "Giriş",
  "/kayit": "Kayıt",
  "/hesabim": "Hesabım",
  "/kvkk": "KVKK aydınlatma metni",
  "/hakkinda": "Hakkında",
};

function pageLabel(page: TopPage): string {
  return page.title ?? PAGE_NAMES[page.path] ?? page.path;
}

const nf = new Intl.NumberFormat("tr-TR");

function dayLabel(day: string): string {
  return new Intl.DateTimeFormat("tr-TR", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${day}T00:00:00Z`));
}

function PageTable({ title, pages }: { title: string; pages: TopPage[] }) {
  return (
    <section className="rounded-lg bg-white p-4 ring-1 ring-gray-200">
      <h2 className="font-semibold">{title}</h2>
      {pages.length === 0 ? (
        <p className="mt-3 text-sm text-gray-500">Henüz görüntülenme yok.</p>
      ) : (
        <ol className="mt-3 divide-y divide-gray-100 text-sm">
          {pages.map((page, i) => (
            <li key={page.path} className="flex items-baseline gap-3 py-2">
              <span className="w-5 text-right text-gray-400">{i + 1}.</span>
              <a
                href={page.path}
                target="_blank"
                rel="noreferrer"
                className="min-w-0 flex-1 truncate hover:underline"
                title={page.path}
              >
                {pageLabel(page)}
              </a>
              <span className="font-semibold tabular-nums">{nf.format(page.views)}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export default async function PageViewsPage() {
  const db = getDb();
  const [stats, pages, stories] = await Promise.all([
    pageViewStats(db),
    topPages(db, { days: 7, limit: 10 }),
    topPages(db, { days: 7, limit: 10, onlyStories: true }),
  ]);
  const max = Math.max(1, ...stats.daily.map((d) => d.views));

  const cards = [
    { label: "Bugün", value: stats.today },
    { label: "Dün", value: stats.yesterday },
    { label: "Son 7 gün", value: stats.last7Days },
    { label: "Son 30 gün", value: stats.last30Days },
    { label: "Toplam", value: stats.allTime },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Site görüntülenme</h1>
        <p className="mt-1 text-sm text-gray-500">
          Her sayfa açılışı bir görüntülenme sayılır (Türkiye saatiyle). Botlar ve admin paneli
          sayılmaz; ziyaretçiye ait IP veya çerez bilgisi tutulmaz.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {cards.map((card) => (
          <div key={card.label} className="rounded-lg bg-white p-4 ring-1 ring-gray-200">
            <div className="text-xs text-gray-500">{card.label}</div>
            <div className="mt-1 text-2xl font-semibold tabular-nums">{nf.format(card.value)}</div>
          </div>
        ))}
      </div>

      <section className="rounded-lg bg-white p-4 ring-1 ring-gray-200">
        <h2 className="font-semibold">Son 14 gün</h2>
        <div className="mt-4 flex h-48 items-end gap-1.5" role="list">
          {stats.daily.map((d) => (
            <div
              key={d.day}
              role="listitem"
              aria-label={`${dayLabel(d.day)}: ${d.views} görüntülenme`}
              className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"
            >
              <span className="text-xs tabular-nums text-gray-600">
                {d.views > 0 ? nf.format(d.views) : ""}
              </span>
              <div className="flex min-h-0 w-full flex-1 items-end">
                <div
                  className="w-full rounded-t bg-blue-600"
                  style={{ height: `${(d.views / max) * 100}%`, minHeight: d.views > 0 ? 2 : 0 }}
                />
              </div>
            </div>
          ))}
        </div>
        <div className="mt-1 flex gap-1.5 border-t border-gray-200 pt-1">
          {stats.daily.map((d) => (
            <span key={d.day} className="min-w-0 flex-1 truncate text-center text-xs text-gray-500">
              {dayLabel(d.day)}
            </span>
          ))}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <PageTable title="En çok okunan haberler (son 7 gün)" pages={stories} />
        <PageTable title="En çok görüntülenen sayfalar (son 7 gün)" pages={pages} />
      </div>
    </div>
  );
}
