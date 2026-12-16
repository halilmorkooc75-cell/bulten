"use client";

import { useActionState } from "react";
import type { FormState } from "@/app/admin/(panel)/actions";
import { SubmitButton } from "./submit-button";

interface Props {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  categories: { slug: string; name: string }[];
  defaults?: {
    title?: string;
    whatHappened?: string;
    whyItMatters?: string;
    categories?: string[];
  };
  withUrl?: boolean;
  submitLabel: string;
}

const field = "mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm";

/** "Ne oldu? / Neden önemli?" kartı; düzenleme ve elle ekleme formlarında ortak. */
export function StoryCardForm({ action, categories, defaults, withUrl, submitLabel }: Props) {
  const [state, formAction] = useActionState(action, {});
  return (
    <form action={formAction} className="space-y-4">
      {withUrl && (
        <label className="block">
          <span className="text-sm font-medium">Kaynak bağlantısı</span>
          <input type="url" name="url" required className={field} placeholder="https://" />
        </label>
      )}
      <label className="block">
        <span className="text-sm font-medium">Başlık</span>
        <input name="title" required defaultValue={defaults?.title} className={field} />
      </label>
      <label className="block">
        <span className="text-sm font-medium">Ne oldu?</span>
        <textarea
          name="whatHappened"
          required
          rows={3}
          defaultValue={defaults?.whatHappened}
          className={field}
        />
      </label>
      <label className="block">
        <span className="text-sm font-medium">Neden önemli?</span>
        <textarea
          name="whyItMatters"
          required
          rows={3}
          defaultValue={defaults?.whyItMatters}
          className={field}
        />
      </label>
      <fieldset>
        <legend className="text-sm font-medium">Kategoriler</legend>
        <div className="mt-2 flex flex-wrap gap-4">
          {categories.map((tag) => (
            <label key={tag.slug} className="flex items-center gap-1.5 text-sm">
              <input
                type="checkbox"
                name="category"
                value={tag.slug}
                defaultChecked={defaults?.categories?.includes(tag.slug)}
              />
              {tag.name}
            </label>
          ))}
        </div>
      </fieldset>
      {state.error && <p className="text-sm text-red-700">{state.error}</p>}
      {state.saved && <p className="text-sm text-green-800">Kaydedildi.</p>}
      <SubmitButton>{submitLabel}</SubmitButton>
    </form>
  );
}
