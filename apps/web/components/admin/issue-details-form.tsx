"use client";

import { useActionState } from "react";
import type { FormState } from "@/app/admin/(panel)/actions";
import { SubmitButton } from "./submit-button";

interface Props {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  defaults: { title: string; intro: string; scheduledFor: string };
  readOnly: boolean;
}

const field = "mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm";

/** Bülten başlığı, giriş yazısı ve gönderim zamanı. Saatler Türkiye saatiyle (UTC+3) girilir. */
export function IssueDetailsForm({ action, defaults, readOnly }: Props) {
  const [state, formAction] = useActionState(action, {});
  return (
    <form action={formAction} className="space-y-4">
      <fieldset disabled={readOnly} className="space-y-4">
        <label className="block">
          <span className="text-sm font-medium">Başlık</span>
          <input name="title" required defaultValue={defaults.title} className={field} />
        </label>
        <label className="block">
          <span className="text-sm font-medium">Giriş yazısı</span>
          <textarea
            name="intro"
            rows={6}
            defaultValue={defaults.intro}
            className={field}
            placeholder="Boş bırakıp Claude'a taslak yazdırabilirsiniz."
          />
        </label>
        <label className="block">
          <span className="text-sm font-medium">Gönderim zamanı (Türkiye saati)</span>
          <input
            type="datetime-local"
            name="scheduledFor"
            defaultValue={defaults.scheduledFor}
            className={field}
          />
          <span className="mt-1 block text-xs text-gray-500">
            Boş bırakılırsa bülten taslak olarak kalır. Gönderim Faz 5&apos;te eklenecek.
          </span>
        </label>
        {/* Türkiye 2016'dan beri sabit UTC+3; getTimezoneOffset() karşılığı -180. */}
        <input type="hidden" name="tzOffsetMinutes" value="-180" />
      </fieldset>
      {state.error && <p className="text-sm text-red-700">{state.error}</p>}
      {!readOnly && <SubmitButton>Bülteni kaydet</SubmitButton>}
    </form>
  );
}
