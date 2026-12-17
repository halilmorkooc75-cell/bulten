"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { subscribeAction, type SubscribeState } from "@/app/(site)/actions";
import { TopicPicker, type CategoryOption } from "./topic-picker";

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
    >
      {pending ? "Gönderiliyor..." : "Abone ol"}
    </button>
  );
}

/** Abonelik formu (haftalık bülten ya da filtreli anlık haberler); çift onaylı. */
export function SubscribeFormClient({
  source = "web",
  categories = [],
}: {
  source?: string;
  categories?: CategoryOption[];
}) {
  const [state, action] = useActionState<SubscribeState, FormData>(subscribeAction, {});

  if (state.sent) {
    return (
      <p role="status" className="rounded-md bg-green-50 p-4 text-sm text-green-900">
        Neredeyse bitti! E-postanıza bir onay bağlantısı gönderdik. Bağlantıya tıkladığınızda
        aboneliğiniz başlar. Birkaç dakika içinde gelmezse gereksiz klasörüne bakın.
      </p>
    );
  }

  return (
    <form action={action} className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row">
        <label className="sr-only" htmlFor={`email-${source}`}>
          E-posta adresi
        </label>
        <input
          id={`email-${source}`}
          type="email"
          name="email"
          required
          autoComplete="email"
          placeholder="eposta@adresiniz.com"
          className="flex-1 rounded-md border border-gray-300 px-3 py-2 text-sm"
        />
        <Submit />
      </div>
      <TopicPicker idPrefix={`abone-${source}`} categories={categories} />
      {/* Bot tuzağı */}
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="hidden"
      />
      <input type="hidden" name="source" value={source} />
      <label className="flex items-start gap-2 text-xs text-gray-600">
        <input type="checkbox" name="consent" required className="mt-0.5" />
        <span>
          Seçtiğim haberleri e-postayla almak istiyorum.{" "}
          <Link href="/gizlilik" className="underline">
            Aydınlatma metnini
          </Link>{" "}
          okudum; istediğim zaman tek tıkla ayrılabilirim.
        </span>
      </label>
      {state.error && <p className="text-sm text-red-700">{state.error}</p>}
    </form>
  );
}
