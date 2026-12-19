"use client";

import { useState } from "react";

/** Bir adresi gösterir ve tek tıkla panoya kopyalar. */
export function CopyLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex max-w-xl items-center gap-2">
      <input
        readOnly
        value={url}
        aria-label="Podcast akışının adresi"
        onFocus={(event) => event.currentTarget.select()}
        className="min-w-0 flex-1 rounded-md bg-white px-3 py-1.5 text-sm text-gray-800 ring-1 ring-gray-300"
      />
      <button
        type="button"
        onClick={async () => {
          await navigator.clipboard?.writeText(url);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }}
        className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-blue-500"
      >
        {copied ? "Kopyalandı" : "Kopyala"}
      </button>
    </div>
  );
}
