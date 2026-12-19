"use client";
import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  MODALITY_LABELS,
  MODELS,
  PROVIDERS,
  SPEED_LABELS,
  type ComparedModel,
} from "@/lib/site/model-compare";

function subscribe(cb: () => void) {
  window.addEventListener("languagechange-bulten", cb);
  return () => window.removeEventListener("languagechange-bulten", cb);
}

type SortKey = "provider" | "input" | "output" | "context" | "speed";

const SORTS: { key: SortKey; tr: string; en: string }[] = [
  { key: "provider", tr: "Şirkete göre", en: "By company" },
  { key: "input", tr: "Giriş fiyatı (ucuzdan)", en: "Input price (low first)" },
  { key: "output", tr: "Çıkış fiyatı (ucuzdan)", en: "Output price (low first)" },
  { key: "context", tr: "Bağlam (büyükten)", en: "Context (largest first)" },
  { key: "speed", tr: "Hız (hızlıdan)", en: "Speed (fastest first)" },
];

const providerOrder = new Map(PROVIDERS.map((p, i) => [p.id, i]));
const providerName = new Map(PROVIDERS.map((p) => [p.id, p.name]));
const providerSlug = new Map(PROVIDERS.map((p) => [p.id, p.companySlug]));

function sortModels(rows: ComparedModel[], key: SortKey) {
  const copy = [...rows];
  const byProvider = (a: ComparedModel, b: ComparedModel) =>
    (providerOrder.get(a.provider) ?? 0) - (providerOrder.get(b.provider) ?? 0);
  if (key === "provider") return copy;
  if (key === "input") return copy.sort((a, b) => a.input - b.input || byProvider(a, b));
  if (key === "output") return copy.sort((a, b) => a.output - b.output || byProvider(a, b));
  if (key === "context") return copy.sort((a, b) => b.context - a.context || byProvider(a, b));
  return copy.sort((a, b) => b.speed - a.speed || a.input - b.input);
}

function money(value: number, en: boolean) {
  const text = value.toLocaleString(en ? "en-US" : "tr-TR", {
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `$${text}`;
}

function tokens(value: number, en: boolean) {
  if (value >= 1_000_000) {
    const m = (value / 1_000_000).toLocaleString(en ? "en-US" : "tr-TR", {
      maximumFractionDigits: 2,
    });
    return en ? `${m}M` : `${m} milyon`;
  }
  return en ? `${value / 1000}K` : `${value / 1000} bin`;
}

const MAX_OUTPUT_PRICE = Math.max(...MODELS.map((m) => m.output));

/** Çıkış fiyatını görsel olarak kıyaslamak için ince çubuk. */
function PriceBar({ value }: { value: number }) {
  const width = Math.max(2, Math.round((value / MAX_OUTPUT_PRICE) * 100));
  return (
    <span className="mt-1 block h-1.5 w-full rounded-full bg-gray-100" aria-hidden="true">
      <span className="block h-1.5 rounded-full bg-blue-600" style={{ width: `${width}%` }} />
    </span>
  );
}

function SpeedDots({ tier, en }: { tier: ComparedModel["speed"]; en: boolean }) {
  const label = en ? SPEED_LABELS[tier].en : SPEED_LABELS[tier].tr;
  return (
    <span className="inline-flex items-center gap-1.5" title={label}>
      <span className="inline-flex gap-0.5" aria-hidden="true">
        {[1, 2, 3, 4].map((i) => (
          <span
            key={i}
            className={`h-2 w-2 rounded-full ${i <= tier ? "bg-emerald-600" : "bg-gray-200"}`}
          />
        ))}
      </span>
      <span>{label}</span>
    </span>
  );
}

function Inputs({ model, en }: { model: ComparedModel; en: boolean }) {
  return (
    <span className="flex flex-wrap gap-1">
      {model.inputs.map((m) => (
        <span
          key={m}
          className="rounded bg-gray-100 px-1.5 py-0.5 text-xs font-medium text-gray-700"
        >
          {en ? MODALITY_LABELS[m].en : MODALITY_LABELS[m].tr}
        </span>
      ))}
    </span>
  );
}

function CompanyLink({ provider }: { provider: string }) {
  const slug = providerSlug.get(provider);
  return (
    <Link href={`/sirketler/${slug}`} className="text-sm text-gray-600 hover:text-blue-700">
      {providerName.get(provider)}
    </Link>
  );
}

/** /modeller: sıralanabilir, şirkete göre süzülebilir model karşılaştırma tablosu. */
export function ModelCompareTable() {
  const en = useSyncExternalStore(
    subscribe,
    () => document.documentElement.lang === "en",
    () => false,
  );
  const [sort, setSort] = useState<SortKey>("provider");
  const [provider, setProvider] = useState<string>("all");
  const rows = sortModels(
    provider === "all" ? MODELS : MODELS.filter((m) => m.provider === provider),
    sort,
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {[{ id: "all", name: en ? "All" : "Tümü" }, ...PROVIDERS].map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setProvider(p.id)}
            aria-pressed={provider === p.id}
            className={`rounded-full border px-3 py-1 text-sm ${
              provider === p.id
                ? "border-blue-700 bg-blue-700 text-white"
                : "border-gray-300 bg-white text-gray-800 hover:border-gray-500"
            }`}
          >
            {p.name}
          </button>
        ))}
        <label className="ml-auto flex items-center gap-2 text-sm text-gray-700">
          {en ? "Sort" : "Sırala"}
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
            className="rounded-lg border border-gray-300 bg-white px-2 py-1 text-sm"
          >
            {SORTS.map((s) => (
              <option key={s.key} value={s.key}>
                {en ? s.en : s.tr}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Geniş ekran: tablo */}
      <div className="hidden overflow-x-auto rounded-xl border border-gray-200 md:block">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-600">
            <tr>
              <th className="px-3 py-3">{en ? "Model" : "Model"}</th>
              <th className="px-3 py-3 text-right">
                {en ? "Input" : "Giriş"}
                <span className="block font-normal normal-case">$ / 1M token</span>
              </th>
              <th className="px-3 py-3 text-right">
                {en ? "Output" : "Çıkış"}
                <span className="block font-normal normal-case">$ / 1M token</span>
              </th>
              <th className="px-3 py-3">{en ? "Context" : "Bağlam"}</th>
              <th className="px-3 py-3">{en ? "Speed" : "Hız"}</th>
              <th className="px-3 py-3">{en ? "Inputs" : "Girdiler"}</th>
              <th className="px-3 py-3">{en ? "Strengths" : "Yetenek"}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {rows.map((m) => (
              <tr key={m.apiId} className="align-top">
                <td className="min-w-[10rem] px-3 py-3">
                  <span className="block font-semibold text-black">{m.name}</span>
                  <CompanyLink provider={m.provider} />
                  <code className="mt-0.5 block text-xs text-gray-500">{m.apiId}</code>
                </td>
                <td className="px-3 py-3 text-right font-semibold tabular-nums">
                  {money(m.input, en)}
                </td>
                <td className="w-28 px-3 py-3 text-right tabular-nums">
                  <span className="font-semibold">{money(m.output, en)}</span>
                  <PriceBar value={m.output} />
                  {m.priceNote && (
                    <span className="mt-1 block text-left text-xs text-gray-500">
                      {en ? m.priceNote.en : m.priceNote.tr}
                    </span>
                  )}
                </td>
                <td className="whitespace-nowrap px-3 py-3 tabular-nums">
                  {tokens(m.context, en)}
                </td>
                <td className="whitespace-nowrap px-3 py-3">
                  <SpeedDots tier={m.speed} en={en} />
                </td>
                <td className="px-3 py-3">
                  <Inputs model={m} en={en} />
                </td>
                <td className="min-w-[14rem] px-3 py-3 text-gray-700">
                  <span className="block">{en ? m.strength.en : m.strength.tr}</span>
                  <span className="mt-1 block text-xs text-gray-500">
                    {en ? m.reasoning.en : m.reasoning.tr}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Telefon: kartlar */}
      <ul className="space-y-3 md:hidden">
        {rows.map((m) => (
          <li key={m.apiId} className="space-y-2 rounded-xl border border-gray-200 p-4">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-semibold text-black">{m.name}</span>
              <CompanyLink provider={m.provider} />
            </div>
            <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
              <div>
                <dt className="text-xs text-gray-500">{en ? "Input / 1M" : "Giriş / 1M"}</dt>
                <dd className="font-semibold tabular-nums">{money(m.input, en)}</dd>
              </div>
              <div>
                <dt className="text-xs text-gray-500">{en ? "Output / 1M" : "Çıkış / 1M"}</dt>
                <dd className="font-semibold tabular-nums">{money(m.output, en)}</dd>
              </div>
              <div>
                <dt className="text-xs text-gray-500">{en ? "Context" : "Bağlam"}</dt>
                <dd className="tabular-nums">{tokens(m.context, en)}</dd>
              </div>
              <div>
                <dt className="text-xs text-gray-500">{en ? "Speed" : "Hız"}</dt>
                <dd>
                  <SpeedDots tier={m.speed} en={en} />
                </dd>
              </div>
            </dl>
            {m.priceNote && (
              <p className="text-xs text-gray-500">{en ? m.priceNote.en : m.priceNote.tr}</p>
            )}
            <Inputs model={m} en={en} />
            <p className="text-sm text-gray-700">{en ? m.strength.en : m.strength.tr}</p>
            <p className="text-xs text-gray-500">{en ? m.reasoning.en : m.reasoning.tr}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
