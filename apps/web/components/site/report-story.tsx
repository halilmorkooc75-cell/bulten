"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { reportStoryAction, type FormState } from "@/app/(site)/actions";
import { REPORT_NOTE_MAX, REPORT_REASONS } from "@/lib/report-reasons";

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-md bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-50"
    >
      {pending ? "Gönderiliyor..." : "Şikayeti gönder"}
    </button>
  );
}

/**
 * Haber sayfasının altındaki "Bu haberi şikayet et" bölümü. Kapalı başlar;
 * açılınca neden seçilip isteğe bağlı açıklama yazılır.
 */
export function ReportStory({ storyId }: { storyId: string }) {
  const [state, action] = useActionState<FormState, FormData>(reportStoryAction, {});

  if (state.sent) {
    return (
      <p role="status" className="text-sm text-green-800">
        Teşekkürler, şikayetiniz editörlerimize iletildi. Haberi inceleyip gerekirse kaldıracağız.
      </p>
    );
  }

  return (
    <details className="group text-sm">
      <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 text-gray-500 hover:text-red-700">
        <span aria-hidden>⚑</span> Bu haberi şikayet et
      </summary>
      <form action={action} className="mt-3 space-y-3 rounded-lg p-4 ring-1 ring-gray-200">
        <input type="hidden" name="storyId" value={storyId} />
        <input
          type="text"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden
          className="hidden"
        />
        <fieldset className="space-y-1.5">
          <legend className="mb-1 font-medium text-gray-900">Sorun nedir?</legend>
          {Object.entries(REPORT_REASONS).map(([value, label]) => (
            <label key={value} className="flex items-center gap-2 text-gray-800">
              <input type="radio" name="reason" value={value} required />
              {label}
            </label>
          ))}
        </fieldset>
        <div className="space-y-1">
          <label htmlFor="report-note" className="block font-medium text-gray-900">
            Açıklama <span className="font-normal text-gray-500">(isteğe bağlı)</span>
          </label>
          <textarea
            id="report-note"
            name="note"
            rows={3}
            maxLength={REPORT_NOTE_MAX}
            placeholder="Haberde neyin yanlış olduğunu kısaca yazın."
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
          />
        </div>
        {state.error && (
          <p role="alert" className="text-red-700">
            {state.error}
          </p>
        )}
        <Submit />
      </form>
    </details>
  );
}
