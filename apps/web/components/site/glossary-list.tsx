"use client";
import { useState, useSyncExternalStore } from "react";
import { foldSearchText } from "@bulten/config/companies";
import { GLOSSARY_SORTED } from "@/lib/site/glossary";

function subscribe(cb: () => void) {
  window.addEventListener("languagechange-bulten", cb);
  return () => window.removeEventListener("languagechange-bulten", cb);
}

const searchable = GLOSSARY_SORTED.map((entry) => ({
  entry,
  text: foldSearchText(
    [entry.term.tr, entry.term.en, entry.short.tr, entry.short.en, ...entry.match.tr].join(" "),
  ),
}));

/** /sozluk listesi: terim kutusuyla süzülür, her terimin kendi bağlantısı var. */
export function GlossaryList() {
  const en = useSyncExternalStore(
    subscribe,
    () => document.documentElement.lang === "en",
    () => false,
  );
  const [query, setQuery] = useState("");
  const q = foldSearchText(query);
  const rows = q ? searchable.filter((row) => row.text.includes(q)) : searchable;
  return (
    <div className="space-y-6">
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={en ? "Search terms, e.g. token" : "Terim ara, ör. token"}
        aria-label={en ? "Search the glossary" : "Sözlükte ara"}
        className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-base"
      />
      {rows.length === 0 && (
        <p className="text-gray-600">{en ? "No matching term." : "Bu aramaya uyan terim yok."}</p>
      )}
      <dl className="divide-y divide-gray-200">
        {rows.map(({ entry }) => (
          <div key={entry.slug} id={entry.slug} className="scroll-mt-24 space-y-2 py-5">
            <dt className="text-lg font-bold text-black">
              <a href={`#${entry.slug}`} className="hover:text-blue-700">
                {en ? entry.term.en : entry.term.tr}
              </a>
            </dt>
            <dd className="font-medium text-gray-800">{en ? entry.short.en : entry.short.tr}</dd>
            <dd className="text-gray-700">{en ? entry.long.en : entry.long.tr}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
