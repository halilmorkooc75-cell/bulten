"use client";

import { useState } from "react";

export interface CategoryOption {
  slug: string;
  name: string;
}

/**
 * Haftalık bülten ya da anlık haber e-postası seçimi. Anlık seçilirse
 * ziyaretçi hangi haberleri istediğini anahtar kelime ve kategoriyle daraltır.
 */
export function TopicPicker({
  idPrefix,
  categories,
  initial,
  followsCompanies = false,
}: {
  idPrefix: string;
  categories: CategoryOption[];
  initial?: { frequency: string; keywords: string[]; categories: string[] };
  /** Şirket takip ediliyorsa boş filtre "her haber" değil, "yalnız o şirketler" demektir. */
  followsCompanies?: boolean;
}) {
  const [frequency, setFrequency] = useState(
    initial?.frequency === "instant" ? "instant" : "weekly",
  );

  return (
    <fieldset className="space-y-3 text-sm">
      <legend className="sr-only">Ne almak istiyorsunuz?</legend>
      <div className="flex flex-col gap-2 sm:flex-row sm:gap-6">
        <label className="flex items-start gap-2">
          <input
            type="radio"
            name="frequency"
            value="weekly"
            checked={frequency === "weekly"}
            onChange={() => setFrequency("weekly")}
            className="mt-0.5"
          />
          <span>
            <strong className="font-semibold">Haftalık bülten</strong>
            <span className="block text-xs text-gray-600">
              Haftanın özeti, haftada bir e-posta.
            </span>
          </span>
        </label>
        <label className="flex items-start gap-2">
          <input
            type="radio"
            name="frequency"
            value="instant"
            checked={frequency === "instant"}
            onChange={() => setFrequency("instant")}
            className="mt-0.5"
          />
          <span>
            <strong className="font-semibold">Anlık haberler</strong>
            <span className="block text-xs text-gray-600">
              Yeni haber yayınlandıkça, yalnız seçtiğiniz konular.
            </span>
          </span>
        </label>
      </div>

      {frequency === "instant" && (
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
