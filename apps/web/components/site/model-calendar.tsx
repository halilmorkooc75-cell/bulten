"use client";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import type { CalendarEntry } from "@/lib/site/model-releases";

const subscribe = (cb: () => void) => {
  window.addEventListener("languagechange-bulten", cb);
  return () => window.removeEventListener("languagechange-bulten", cb);
};

const dateKey = (date: Date) => date.toISOString().slice(0, 10);

/** "https://www.anthropic.com/news/..." → "anthropic.com" */
function host(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function EntryTag({ entry, en }: { entry: CalendarEntry; en: boolean }) {
  if (entry.status === "announced")
    return (
      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
        {en ? "Announced" : "Duyuruldu"}
      </span>
    );
  if (entry.auto)
    return (
      <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-semibold text-gray-600">
        {en ? "From the news" : "Haberden eklendi"}
      </span>
    );
  return null;
}

export function ModelCalendar({ entries, checked }: { entries: CalendarEntry[]; checked: string }) {
  const en = useSyncExternalStore(
    subscribe,
    () => document.documentElement.lang === "en",
    () => false,
  );
  const t = (tr: string, eng: string) => (en ? eng : tr);
  const dated = entries.filter((r) => r.date);
  const undated = entries.filter((r) => !r.date);
  const today = useSyncExternalStore(
    subscribe,
    () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" }),
    () => checked,
  );
  const [chosen, setChosen] = useState("");
  const [company, setCompany] = useState("");
  const month = chosen || today.slice(0, 7);
  const start = new Date(month + "-01T00:00:00Z");
  const offset = (start.getUTCDay() + 6) % 7;
  const shift = (n: number) =>
    dateKey(new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + n, 1))).slice(0, 7);
  const days = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0)).getUTCDate();
  const byCompany = (r: CalendarEntry) => !company || r.company === company;
  const filtered = dated.filter(byCompany);
  const rows = filtered.filter((r) => r.date!.startsWith(month));
  const upcoming = undated.filter(byCompany);
  const companies = [...new Map(entries.map((r) => [r.company, r.companyName])).entries()].sort(
    (a, b) => a[1].localeCompare(b[1], "tr"),
  );
  const btn = "rounded-lg border border-gray-200 px-3 py-2 text-sm font-semibold hover:bg-gray-100";
  const formatDay = (iso: string) => iso.split("-").reverse().join(".");

  return (
    <section translate="no">
      <h1 className="text-3xl font-bold tracking-tight">
        {t("Model çıkış takvimi", "Model release calendar")}
      </h1>
      <p className="mt-2 max-w-2xl text-sm text-gray-600">
        {t(
          "Sitedeki büyük yapay zekâ şirketlerinin yeni model çıkışları, kendi günlerinde. Her kayıt resmî duyuruya ya da güvenilir habere bağlı; kaynağı açmak için model adına dokunun. Yeni çıkışlar haberlerden otomatik eklenir.",
          "New model releases from the major AI companies on this site, each on its own day. Every entry links to an official announcement or a reliable report; tap a model to open its source. New releases are added automatically from the news.",
        )}
      </p>

      <div className="my-6 flex flex-wrap items-center gap-2">
        <button
          className={btn}
          aria-label={t("Önceki ay", "Previous month")}
          onClick={() => setChosen(shift(-1))}
        >
          ‹
        </button>
        <h2 aria-live="polite" className="min-w-36 text-center text-lg font-bold capitalize">
          {start.toLocaleDateString(en ? "en-US" : "tr-TR", {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
          })}
        </h2>
        <button
          className={btn}
          aria-label={t("Sonraki ay", "Next month")}
          onClick={() => setChosen(shift(1))}
        >
          ›
        </button>
        <button className={btn} onClick={() => setChosen("")}>
          {t("Bugün", "Today")}
        </button>
        <select
          aria-label={t("Şirket", "Company")}
          className={btn + " bg-white sm:ml-auto"}
          value={company}
          onChange={(e) => {
            const c = e.target.value;
            setCompany(c);
            const last = dated.filter((r) => r.company === c).at(-1);
            if (c && last) setChosen(last.date!.slice(0, 7));
          }}
        >
          <option value="">{t("Tüm şirketler", "All companies")}</option>
          {companies.map(([slug, name]) => (
            <option key={slug} value={slug}>
              {name}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-7 gap-px overflow-hidden rounded-xl border border-gray-200 bg-gray-200">
        {t("Pzt Sal Çar Per Cum Cmt Paz", "Mon Tue Wed Thu Fri Sat Sun")
          .split(" ")
          .map((d) => (
            <div
              key={d}
              className="bg-gray-50 py-3 text-center text-xs font-semibold text-gray-600"
            >
              {d}
            </div>
          ))}
        {Array.from({ length: Math.ceil((days + offset) / 7) * 7 }, (_, i) => {
          const d = i - offset + 1;
          const key = month + "-" + String(d).padStart(2, "0");
          return d < 1 || d > days ? (
            <div key={i} className="bg-gray-50" />
          ) : (
            <div key={i} className="min-h-20 bg-white p-1 sm:min-h-24 sm:p-2">
              <time
                dateTime={key}
                className={
                  "inline-block w-6 rounded-full text-center text-sm leading-6 " +
                  (key === today ? "bg-blue-600 font-bold text-white" : "")
                }
              >
                {d}
              </time>
              {rows
                .filter((r) => r.date === key)
                .map((r) => (
                  <a
                    key={r.company + r.model}
                    href={r.url}
                    target="_blank"
                    rel="noreferrer"
                    title={`${r.companyName} · ${r.model} · ${t("Kaynak", "Source")}: ${host(r.url)}`}
                    style={{ borderLeftColor: r.color }}
                    className={
                      "mt-1 block rounded border-l-4 bg-gray-100 p-1 text-[10px] font-bold leading-tight wrap-anywhere hover:underline sm:text-xs " +
                      (r.status === "announced" ? "border-dashed opacity-80" : "")
                    }
                  >
                    <span className="hidden font-normal text-gray-600 sm:block">
                      {r.companyName}
                    </span>
                    {r.model}
                    {r.status === "announced" && (
                      <span className="block font-normal text-amber-700">
                        {t("planlanan", "planned")}
                      </span>
                    )}
                  </a>
                ))}
            </div>
          );
        })}
      </div>
      {!rows.length && (
        <p className="my-4 text-sm text-gray-600">
          {t(
            "Bu ay için doğrulanmış bir kayıt yok.",
            "No verified releases listed for this month.",
          )}
        </p>
      )}

      <div className="mt-8">
        <h2 className="text-xl font-bold">
          {t("Duyuruldu, tarihi kesin değil", "Announced, no exact date yet")}
        </h2>
        <p className="mt-1 text-sm text-gray-600">
          {t(
            "Şirketin resmî olarak duyurduğu ama çıkış gününü vermediği modeller. Söylenti ve sızıntılar listelenmez.",
            "Models the company has officially announced without a release day. Rumours and leaks are not listed.",
          )}
        </p>
        {upcoming.length ? (
          <ul className="mt-3">
            {upcoming.map((r) => (
              <li
                key={r.company + r.model}
                className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-gray-200 py-3 text-sm"
              >
                <Link href={"/sirketler/" + r.company} className="text-gray-600 hover:underline">
                  {r.companyName}
                </Link>
                <a
                  className="font-semibold hover:underline"
                  href={r.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  {r.model} ↗
                </a>
                <EntryTag entry={r} en={en} />
                {r.expected && (
                  <span className="text-gray-600 sm:ml-auto">
                    {en ? r.expected.en : r.expected.tr}
                  </span>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="my-3 text-sm text-gray-600">
            {t("Şu an bekleyen bir duyuru yok.", "No pending announcements right now.")}
          </p>
        )}
      </div>

      <details className="mt-8">
        <summary className="cursor-pointer font-semibold">
          {t("Tüm çıkışlar", "All releases")} ({filtered.length})
        </summary>
        {[...filtered].reverse().map((r) => (
          <div
            key={r.company + r.model}
            className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-gray-200 py-3 text-sm"
          >
            <button
              className="tabular-nums text-gray-600 hover:underline"
              onClick={() => setChosen(r.date!.slice(0, 7))}
            >
              {formatDay(r.date!)}
            </button>
            <Link href={"/sirketler/" + r.company}>{r.companyName}</Link>
            <EntryTag entry={r} en={en} />
            <a
              className="font-semibold hover:underline sm:ml-auto"
              href={r.url}
              target="_blank"
              rel="noreferrer"
            >
              {r.model} ↗
            </a>
            <span className="w-full text-xs text-gray-500 sm:w-auto">
              {t("Kaynak", "Source")}: {host(r.url)}
            </span>
          </div>
        ))}
      </details>

      <p className="mt-6 text-xs text-gray-500">
        {t(
          `Liste en son ${formatDay(checked)} tarihinde web'de doğrulandı.`,
          `List last verified on the web on ${formatDay(checked)}.`,
        )}
      </p>
    </section>
  );
}
