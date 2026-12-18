"use client";

import { useRouter } from "next/navigation";
import { useId, useMemo, useRef, useState } from "react";
import { suggestCompanies, type CompanySuggestion } from "@bulten/config/companies";

/**
 * Başlıktaki arama kutusu. Yazarken (tek harften itibaren) adı o harflerle
 * başlayan şirketleri önerir; Türkçe harf farkı önemsizdir ("nvıdıa" → NVIDIA).
 * Enter haberlerde arar; öneriye tıklamak şirket sayfasını açar.
 */
export function SiteSearch({
  companies,
  logos,
}: {
  companies: CompanySuggestion[];
  logos: string[];
}) {
  const router = useRouter();
  const listId = useId();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const logoSet = useMemo(() => new Set(logos), [logos]);
  const suggestions = useMemo(() => suggestCompanies(query, companies, 6), [query, companies]);
  const showList = open && suggestions.length > 0;

  function goToCompany(slug: string) {
    setOpen(false);
    setQuery("");
    router.push(`/sirketler/${slug}`);
  }

  return (
    <form
      action="/ara"
      role="search"
      className="relative"
      onSubmit={(event) => {
        if (showList && active >= 0) {
          event.preventDefault();
          goToCompany(suggestions[active]!.slug);
        }
      }}
    >
      <label htmlFor="site-search" className="sr-only">
        Haberlerde ve şirketlerde ara
      </label>
      <input
        id="site-search"
        type="search"
        name="q"
        autoComplete="off"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
        value={query}
        placeholder="Haber ya da şirket ara"
        className="w-40 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm sm:w-56"
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => {
          blurTimer.current = setTimeout(() => setOpen(false), 150);
        }}
        onKeyDown={(event) => {
          if (!showList) return;
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setActive((i) => (i + 1) % suggestions.length);
          } else if (event.key === "ArrowUp") {
            event.preventDefault();
            setActive((i) => (i <= 0 ? suggestions.length - 1 : i - 1));
          } else if (event.key === "Escape") {
            setOpen(false);
          }
        }}
      />
      {showList && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Şirket önerileri"
          className="absolute right-0 z-30 mt-1 w-64 overflow-hidden rounded-md border border-gray-200 bg-white py-1 text-sm shadow-lg"
          onMouseDown={() => {
            // Tıklama input'un blur'undan önce listeyi kapatmasın.
            if (blurTimer.current) clearTimeout(blurTimer.current);
          }}
        >
          <li className="px-3 py-1 text-xs font-medium text-gray-500" aria-hidden="true">
            Şirketler
          </li>
          {suggestions.map((company, index) => (
            <li
              key={company.slug}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              className={`flex cursor-pointer items-center gap-2 px-3 py-1.5 ${
                index === active ? "bg-gray-100" : "hover:bg-gray-50"
              }`}
              onMouseEnter={() => setActive(index)}
              onClick={() => goToCompany(company.slug)}
            >
              {logoSet.has(company.slug) ? (
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded bg-[#fff] p-0.5 ring-1 ring-gray-200">
                  <img
                    src={`/sirket-logolari/${company.slug}.svg`}
                    alt=""
                    className="max-h-full max-w-full object-contain"
                  />
                </span>
              ) : (
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded bg-gray-200 text-xs font-bold text-gray-700">
                  {company.name[0]}
                </span>
              )}
              <span className="truncate font-medium text-gray-900">{company.name}</span>
              {company.ticker && (
                <span className="ml-auto text-xs text-gray-500">{company.ticker}</span>
              )}
            </li>
          ))}
          <li className="border-t border-gray-100 px-3 py-1.5 text-xs text-gray-500">
            Enter: haberlerde &quot;{query.trim()}&quot; ara
          </li>
        </ul>
      )}
    </form>
  );
}
