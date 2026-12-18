import Link from "next/link";
import { getCompany } from "@bulten/config/companies";
import { formatDate } from "@/components/admin/labels";
import { listCategories } from "@/lib/admin/stories";
import {
  isSubscriberView,
  listSubscribers,
  subscriberStats,
  SUBSCRIBERS_PAGE_SIZE,
  type SubscriberFrequency,
  type SubscriberStatus,
  type SubscriberView,
} from "@/lib/admin/subscribers";
import { getDb } from "@/lib/db";

export const metadata = { title: "Aboneler" };

const VIEW_LABELS: Record<SubscriberView, string> = {
  all: "Tümü",
  active: "Abone",
  pending: "Abone değil / onay bekliyor",
  left: "Ayrılan",
};

const STATUS_LABELS: Record<SubscriberStatus, { label: string; className: string }> = {
  active: { label: "Abone", className: "bg-green-50 text-green-700 ring-green-200" },
  pending: { label: "Abone değil", className: "bg-gray-100 text-gray-700 ring-gray-200" },
  unsubscribed: { label: "Ayrıldı", className: "bg-amber-50 text-amber-800 ring-amber-200" },
  bounced: { label: "Adres geçersiz", className: "bg-red-50 text-red-700 ring-red-200" },
  complained: { label: "Spam dedi", className: "bg-red-50 text-red-700 ring-red-200" },
};

const FREQUENCY_LABELS: Record<SubscriberFrequency, string> = {
  weekly: "Haftalık bülten",
  daily: "Günlük",
  instant: "Anlık",
};

function href(params: { gorunum?: string; ara?: string; sayfa?: number }) {
  const search = new URLSearchParams();
  if (params.gorunum && params.gorunum !== "all") search.set("gorunum", params.gorunum);
  if (params.ara) search.set("ara", params.ara);
  if (params.sayfa && params.sayfa > 1) search.set("sayfa", String(params.sayfa));
  const query = search.toString();
  return query ? `?${query}` : "?";
}

export default async function SubscribersPage({
  searchParams,
}: {
  searchParams: Promise<{ gorunum?: string; ara?: string; sayfa?: string }>;
}) {
  const params = await searchParams;
  const view: SubscriberView = isSubscriberView(params.gorunum) ? params.gorunum : "all";
  const search = (params.ara ?? "").trim().slice(0, 100);
  const page = Math.max(1, Number.parseInt(params.sayfa ?? "1", 10) || 1);
  const db = getDb();
  const [{ rows, total }, stats, categories] = await Promise.all([
    listSubscribers(db, { view, search, page }),
    subscriberStats(db),
    listCategories(db),
  ]);
  const categoryNames = new Map(categories.map((c) => [c.slug, c.name]));
  const pageCount = Math.max(1, Math.ceil(total / SUBSCRIBERS_PAGE_SIZE));
  const viewCounts: Record<SubscriberView, number> = {
    all: stats.total,
    active: stats.active,
    pending: stats.pending,
    left: stats.left,
  };

  const cards = [
    { label: "Aktif abone", value: stats.active, note: `son 7 günde +${stats.newThisWeek}` },
    { label: "Haftalık bülten", value: stats.weekly },
    { label: "Anlık e-posta", value: stats.instant },
    { label: "Üye hesabı", value: stats.accounts, note: "şifreyle kayıtlı" },
    { label: "Ayrılan", value: stats.left },
  ];

  return (
    <div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {cards.map((card) => (
          <div key={card.label} className="rounded-lg bg-white p-4 ring-1 ring-gray-200">
            <div className="text-xs text-gray-500">{card.label}</div>
            <div className="mt-1 text-2xl font-semibold">{card.value}</div>
            {card.note && <div className="text-xs text-gray-500">{card.note}</div>}
          </div>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        {(Object.keys(VIEW_LABELS) as SubscriberView[]).map((key) => (
          <Link
            key={key}
            href={href({ gorunum: key, ara: search })}
            className={`rounded-full px-3 py-1 text-sm ${
              key === view
                ? "bg-gray-900 text-white"
                : "bg-white text-gray-700 ring-1 ring-gray-200"
            }`}
          >
            {VIEW_LABELS[key]} ({viewCounts[key]})
          </Link>
        ))}
        <form className="ml-auto flex gap-2" action="/admin/aboneler">
          {view !== "all" && <input type="hidden" name="gorunum" value={view} />}
          <input
            type="search"
            name="ara"
            defaultValue={search}
            placeholder="E-posta ara"
            className="rounded-md border border-gray-300 bg-white px-3 py-1 text-sm"
          />
          <button
            type="submit"
            className="rounded-md bg-white px-3 py-1 text-sm ring-1 ring-gray-300 hover:bg-gray-50"
          >
            Ara
          </button>
          <a
            href={`/admin/aboneler/indir${href({ gorunum: view, ara: search }).replace(/^\?$/, "")}`}
            className="rounded-md bg-white px-3 py-1 text-sm ring-1 ring-gray-300 hover:bg-gray-50"
          >
            Excel (CSV) indir
          </a>
        </form>
      </div>
      <p className="mt-3 text-sm text-gray-600">
        Abone olan ya da sitede hesap açan herkes burada listelenir. &quot;Abone değil&quot; olanlar hesap açmış ama
        bültene abone olmamış (ya da onay bağlantısına tıklamamış) kişilerdir.
      </p>

      {rows.length === 0 ? (
        <p className="mt-12 text-center text-gray-500">
          {search ? `"${search}" ile eşleşen kayıt yok.` : "Bu görünümde kayıt yok."}
        </p>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-lg bg-white ring-1 ring-gray-200">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-gray-200 text-xs text-gray-500">
              <tr>
                <th className="px-4 py-2 font-medium">E-posta</th>
                <th className="px-4 py-2 font-medium">Durum</th>
                <th className="px-4 py-2 font-medium">Abonelik</th>
                <th className="px-4 py-2 font-medium">İlgi alanları</th>
                <th className="px-4 py-2 font-medium">Kayıt</th>
                <th className="px-4 py-2 font-medium">Abone oldu / ayrıldı</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {rows.map((row) => {
                const status = STATUS_LABELS[row.status];
                const interests = [
                  ...row.categories.map((slug) => categoryNames.get(slug) ?? slug),
                  ...row.keywords.map((k) => `“${k}”`),
                ];
                const companies = row.companies.map((slug) => getCompany(slug)?.name ?? slug);
                return (
                  <tr key={row.id} className="align-top">
                    <td className="px-4 py-2">
                      <div className="font-medium break-all">{row.email}</div>
                      {row.hasAccount && (
                        <div className="text-xs text-gray-500">Üye hesabı var</div>
                      )}
                    </td>
                    <td className="px-4 py-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ${status.className}`}
                      >
                        {status.label}
                      </span>
                    </td>
                    <td className="px-4 py-2 whitespace-nowrap">
                      {row.status === "active" ? FREQUENCY_LABELS[row.frequency] : "-"}
                    </td>
                    <td className="px-4 py-2 text-xs text-gray-700">
                      {interests.length > 0 && <div>{interests.join(", ")}</div>}
                      {companies.length > 0 && (
                        <div className="text-gray-500">Takip: {companies.join(", ")}</div>
                      )}
                      {interests.length === 0 && companies.length === 0 && (
                        <span className="text-gray-400">-</span>
                      )}
                    </td>
                    <td className="px-4 py-2 text-xs whitespace-nowrap text-gray-600">
                      {formatDate(row.createdAt)}
                    </td>
                    <td className="px-4 py-2 text-xs whitespace-nowrap text-gray-600">
                      {row.unsubscribedAt
                        ? `Ayrıldı: ${formatDate(row.unsubscribedAt)}`
                        : formatDate(row.confirmedAt)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {pageCount > 1 && (
        <div className="mt-4 flex items-center justify-center gap-4 text-sm">
          {page > 1 ? (
            <Link
              href={href({ gorunum: view, ara: search, sayfa: page - 1 })}
              className="underline"
            >
              ← Önceki
            </Link>
          ) : (
            <span className="text-gray-400">← Önceki</span>
          )}
          <span className="text-gray-600">
            Sayfa {page} / {pageCount} · {total} kayıt
          </span>
          {page < pageCount ? (
            <Link
              href={href({ gorunum: view, ara: search, sayfa: page + 1 })}
              className="underline"
            >
              Sonraki →
            </Link>
          ) : (
            <span className="text-gray-400">Sonraki →</span>
          )}
        </div>
      )}
    </div>
  );
}
