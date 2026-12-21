"use client";

import { useEffect, useRef, type MouseEvent, type ReactNode } from "react";

/**
 * Tıklayınca açılan kutu (menü başlıkları, "Şirket seç"). <details> olduğu için
 * JavaScript yüklenmeden de çalışır; burada yalnız dışarı tıklama, Esc ve
 * bağlantı seçimiyle kapanma eklenir.
 */
export function Dropdown({
  label,
  className = "",
  summaryClassName = "",
  panelClassName = "",
  children,
}: {
  label: ReactNode;
  className?: string;
  summaryClassName?: string;
  panelClassName?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    function onPointerDown(event: PointerEvent) {
      const details = ref.current;
      if (details?.open && !details.contains(event.target as Node)) details.open = false;
    }
    function onKeyDown(event: KeyboardEvent) {
      const details = ref.current;
      if (event.key !== "Escape" || !details?.open) return;
      const hadFocus = details.contains(document.activeElement);
      details.open = false;
      if (hadFocus) details.querySelector("summary")?.focus();
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  // Başlık sayfalar arasında yerinde kaldığı için bağlantı seçilince elle kapatılır.
  function closeOnLink(event: MouseEvent) {
    if ((event.target as Element).closest("a") && ref.current) ref.current.open = false;
  }

  return (
    <details ref={ref} className={`group ${className}`}>
      <summary
        className={`flex cursor-pointer select-none list-none items-center gap-1 [&::-webkit-details-marker]:hidden ${summaryClassName}`}
      >
        {label}
        <svg
          viewBox="0 0 12 12"
          aria-hidden="true"
          className="h-3 w-3 shrink-0 fill-none stroke-current transition-transform group-open:rotate-180"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m2.5 4.5 3.5 3.5 3.5-3.5" />
        </svg>
      </summary>
      <div
        onClick={closeOnLink}
        className={`absolute top-full z-30 mt-2 rounded-md border border-gray-200 bg-white shadow-lg ${panelClassName}`}
      >
        {children}
      </div>
    </details>
  );
}
