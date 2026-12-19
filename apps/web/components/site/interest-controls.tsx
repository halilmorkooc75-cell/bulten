"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { INTEREST_COOKIE, INTEREST_OFF } from "@/lib/site/interests";
import { writeInterestCookie } from "./reading-recorder";

/** "Okuduğum konuları hatırla" açma/kapama ve sıfırlama düğmeleri. */
export function InterestControls({
  enabled,
  hasHistory,
}: {
  enabled: boolean;
  hasHistory: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function update(value: string | null) {
    if (value === null) {
      document.cookie = `${INTEREST_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
    } else {
      writeInterestCookie(value);
    }
    startTransition(() => router.refresh());
  }

  return (
    <div className="flex flex-wrap items-center gap-3 text-sm">
      <label className="flex items-center gap-2 text-gray-700">
        <input
          type="checkbox"
          checked={enabled}
          disabled={pending}
          onChange={(event) => update(event.target.checked ? null : INTEREST_OFF)}
        />
        Okuduğum konuları hatırla
      </label>
      {enabled && hasHistory && (
        <button
          type="button"
          disabled={pending}
          onClick={() => update(null)}
          className="rounded-md px-3 py-1 text-gray-700 ring-1 ring-gray-300 hover:bg-gray-50 disabled:opacity-50"
        >
          Okuma geçmişini sıfırla
        </button>
      )}
    </div>
  );
}
