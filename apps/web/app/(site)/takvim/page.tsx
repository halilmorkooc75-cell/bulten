"use client";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { modelHistory, type Release } from "@/lib/site/model-history";

const recent: readonly Release[] = [
  [
    "2026-02-05",
    "Anthropic",
    "anthropic",
    "Claude Opus 4.6",
    "https://www.anthropic.com/news/claude-opus-4-6",
  ],
  [
    "2026-02-17",
    "Anthropic",
    "anthropic",
    "Claude Sonnet 4.6",
    "https://www.anthropic.com/news/claude-sonnet-4-6",
  ],
  [
    "2026-02-19",
    "Google",
    "alphabet",
    "Gemini 3.1 Pro · Preview",
    "https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-3-1-pro/",
  ],
  ["2026-03-05", "OpenAI", "openai", "GPT-5.4", "https://openai.com/index/introducing-gpt-5-4/"],
  [
    "2026-04-16",
    "Anthropic",
    "anthropic",
    "Claude Opus 4.7",
    "https://www.anthropic.com/news/claude-opus-4-7",
  ],
  ["2026-04-23", "OpenAI", "openai", "GPT-5.5", "https://openai.com/index/introducing-gpt-5-5/"],
  [
    "2026-09-22",
    "Anthropic",
    "anthropic",
    "Claude Opus 5.5",
    "https://www.anthropic.com/claude-opus-5-5",
  ],
  [
    "2026-10-06",
    "Mistral AI",
    "mistral-ai",
    "Mistral Large 4",
    "https://mistral.ai/news/mistral-large-4/",
  ],
  [
    "2026-11-17",
    "OpenAI",
    "openai",
    "GPT-6.2 Astra & Sol",
    "https://openai.com/index/introducing-gpt-6-2-astra-sol/",
  ],
  [
    "2026-12-11",
    "OpenAI",
    "openai",
    "GPT-6.3 Astra",
    "https://openai.com/index/introducing-gpt-6-3-astra/",
  ],
  [
    "2026-12-14",
    "DeepSeek",
    "deepseek",
    "DeepSeek V4.1 Flash 1214",
    "https://api-docs.deepseek.com/news/news261214/",
  ],
];
// Geçmişten bugüne tüm çıkışlar, tarih sırasıyla.
const releases = [...modelHistory, ...recent].sort((a, b) => a[0].localeCompare(b[0]));
const subscribe = (cb: () => void) => {
  window.addEventListener("languagechange-bulten", cb);
  return () => window.removeEventListener("languagechange-bulten", cb);
};
const dateKey = (date: Date) => date.toISOString().slice(0, 10);
export default function Calendar() {
  const en = useSyncExternalStore(
    subscribe,
    () => document.documentElement.lang === "en",
    () => false,
  );
  const t = (tr: string, eng: string) => (en ? eng : tr);
  const today = useSyncExternalStore(
    subscribe,
    () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" }),
    () => releases[releases.length - 1]![0],
  );
  const [chosen, setChosen] = useState("");
  const [company, setCompany] = useState("");
  const month = chosen || today.slice(0, 7);
  const start = new Date(month + "-01T00:00:00Z");
  const offset = (start.getUTCDay() + 6) % 7;
  const shift = (n: number) =>
    dateKey(new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + n, 1))).slice(0, 7);
  const days = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0)).getUTCDate();
  const filtered = releases.filter((r) => !company || r[1] === company);
  const rows = filtered.filter((r) => r[0].startsWith(month));
  const btn = "rounded-lg border border-gray-200 px-3 py-2 text-sm font-semibold hover:bg-gray-100";
  return (
    <section translate="no">
      <h1 className="text-3xl font-bold tracking-tight">
        {t("Model çıkış takvimi", "Model release calendar")}
      </h1>
      <p className="mt-2 text-sm text-gray-600">
        {t(
          "GPT-2'den (2019) ve ChatGPT'den bu yana resmî duyurulardan seçilen çıkışlar. Kaynağı açmak için model adına dokunun.",
          "Releases from official announcements since GPT-2 (2019) and ChatGPT. Tap a model to open its source.",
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
            if (c)
              setChosen(
                releases
                  .filter((r) => r[1] === c)
                  .at(-1)![0]
                  .slice(0, 7),
              );
          }}
        >
          <option value="">{t("Tüm şirketler", "All companies")}</option>
          {[...new Set(releases.map((r) => r[1]))].sort().map((c) => (
            <option key={c}>{c}</option>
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
                .filter((r) => r[0] === key)
                .map((r) => (
                  <a
                    key={r[1] + r[3]}
                    href={r[4]}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 block rounded border-l-2 border-blue-500 bg-gray-100 p-1 text-[10px] font-bold leading-tight wrap-anywhere hover:underline sm:text-xs"
                  >
                    <span className="hidden font-normal text-gray-600 sm:block">{r[1]}</span>
                    {r[3]}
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
      <details className="mt-6" open={!rows.length}>
        <summary className="cursor-pointer font-semibold">
          {t("Tüm çıkışlar", "All releases")} ({filtered.length})
        </summary>
        {[...new Set(filtered.map((r) => r[0].slice(0, 4)))].reverse().map((year) => (
          <div key={year}>
            <h3 className="mt-6 border-b-2 border-gray-300 py-2 text-lg font-bold">
              {year}{" "}
              <span className="text-sm font-normal text-gray-600">
                ({filtered.filter((r) => r[0].startsWith(year)).length})
              </span>
            </h3>
            {filtered
              .filter((r) => r[0].startsWith(year))
              .reverse()
              .map(([date, name, slug, model, url]) => (
                <div
                  key={date + model}
                  className="flex flex-wrap items-center gap-3 border-b border-gray-200 py-3 text-sm"
                >
                  <button
                    className="tabular-nums text-gray-600 hover:underline"
                    onClick={() => setChosen(date.slice(0, 7))}
                  >
                    {date.split("-").reverse().join(".")}
                  </button>
                  {slug ? <Link href={"/sirketler/" + slug}>{name}</Link> : <span>{name}</span>}
                  <a
                    className="font-semibold hover:underline sm:ml-auto"
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {model} ↗
                  </a>
                </div>
              ))}
          </div>
        ))}
      </details>
    </section>
  );
}
