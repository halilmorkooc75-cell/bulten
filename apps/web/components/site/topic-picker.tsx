"use client";

import { useState } from "react";

export interface CategoryOption {
  slug: string;
  name: string;
}

/**
 * Abonelikte ne gönderileceği: anlık haberler, günlük özet ve haftalık AI
 * raporu; birden çoğu birlikte seçilebilir. Anlık seçilirse ziyaretçi hangi
 * haberleri istediğini anahtar kelime ve kategoriyle daraltır.
 */
export function TopicPicker({
  idPrefix,
  categories,
  initial,
  followsCompanies = false,
}: {
  idPrefix: string;
  categories: CategoryOption[];
  initial?: {
    frequency: string;
    keywords: string[];
    categories: string[];
    dailyDigest?: boolean;
    weeklyReport?: boolean;
  };
  /** Şirket takip ediliyorsa boş filtre "her haber" değil, "yalnız o şirketler" demektir. */
  followsCompanies?: boolean;
}) {
  const [instant, setInstant] = useState(initial?.frequency === "instant");
  const [daily, setDaily] = useState(initial?.dailyDigest ?? false);
  const [weekly, setWeekly] = useState(initial?.weeklyReport ?? false);

  const option = (
    name: string,
    checked: boolean,
    onChange: (value: boolean) => void,
    title: string,
    description: string,
  ) => (
    <label
      className={`flex flex-1 items-start gap-2 rounded-md p-3 ring-1 ${checked ? "bg-blue-50 ring-blue-300" : "ring-gray-200"}`}
    >
      <input
        type="checkbox"
        name={name}
        value={name === "frequency" ? "instant" : "on"}
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-0.5"
      />
      <span>
        <strong className="font-semibold">{title}</strong>
        <span className="block text-xs text-gray-600">{description}</span>
      </span>
    </label>
  );

  return (
    <fieldset className="space-y-3 text-sm">
      <legend className="mb-2 font-medium">
        Ne almak istiyorsunuz?{" "}
        <span className="font-normal text-gray-600">(birden fazla seçebilirsiniz)</span>
      </legend>
      <div className="flex flex-col gap-2 sm:flex-row">
        {option(
          "frequency",
          instant,
          setInstant,
          "Anlık haberler",
          "Yeni haber yayınlandıkça, yalnız seçtiğiniz konular.",
        )}
        {option(
          "daily_digest",
          daily,
          setDaily,
          "Günlük özet",
          "Her sabah 08:00'de günün en önemli 5 haberi, tek e-posta.",
        )}
        {option(
          "weekly_report",
          weekly,
          setWeekly,
          "Haftalık AI raporu",
          "Pazartesi sabahı: haftanın özeti, hisse hareketleri, yeni modeller.",
        )}
      </div>
      {!instant && !daily && !weekly && (
        <p className="text-xs text-amber-800">
          {followsCompanies
            ? "Hiçbirini seçmezseniz yalnız takip ettiğiniz şirketlerin haberleri gelir."
            : "En az birini seçin; yoksa size e-posta gönderemeyiz."}
        </p>
      )}

      {instant && (
        <div className="space-y-3 rounded-md border border-gray-200 bg-white p-3">
          <div className="space-y-1">
            <label htmlFor={`${idPrefix}-keywords`} className="block font-medium">
              Hangi konular? <span className="font-normal text-gray-600">(virgülle ayırın)</span>
            </label>
            <input
              id={`${idPrefix}-keywords`}
              type="text"
              name="keywords"
              defaultValue={initial?.keywords.join(", ")}
              maxLength={600}
              placeholder="ör. chatgpt, claude, gemini"
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
            />
            <p className="text-xs text-gray-600">
              Başlığında ya da özetinde bu kelimelerden biri geçen haberler gönderilir.
            </p>
          </div>
          {categories.length > 0 && (
            <div className="space-y-1">
              <p className="font-medium">
                ve/veya kategoriler{" "}
                <span className="font-normal text-gray-600">(isteğe bağlı)</span>
              </p>
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                {categories.map((category) => (
                  <label key={category.slug} className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      name="categories"
                      value={category.slug}
                      defaultChecked={initial?.categories.includes(category.slug)}
                    />
                    {category.name}
                  </label>
                ))}
              </div>
            </div>
          )}
          <p className="text-xs text-gray-600">
            {followsCompanies
              ? "Hiçbir konu ya da kategori seçmezseniz yalnız takip ettiğiniz şirketlerin haberleri gönderilir."
              : "Hiçbir konu ya da kategori seçmezseniz sitede yayınlanan bütün haberler gönderilir."}
          </p>
        </div>
      )}
    </fieldset>
  );
}
