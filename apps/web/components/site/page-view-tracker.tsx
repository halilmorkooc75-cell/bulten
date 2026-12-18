"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/**
 * Her sayfa açılışında (sayfalar arası geçişler dahil) sayfa yolunu bildirir.
 * Yalnızca yol gönderilir; sorgu dizesi, çerez veya kimlik bilgisi gönderilmez.
 */
// Aynı sayfa için arka arkaya iki bildirim gitmesin (React geliştirme modunda efektler iki kez çalışır).
let lastReported: string | null = null;

export function PageViewTracker() {
  const pathname = usePathname();
  useEffect(() => {
    if (!pathname || pathname === lastReported) return;
    lastReported = pathname;
    const body = JSON.stringify({ path: pathname });
    const blob = new Blob([body], { type: "application/json" });
    if (navigator.sendBeacon?.("/api/goruntulenme", blob)) return;
    void fetch("/api/goruntulenme", {
      method: "POST",
      body,
      headers: { "content-type": "application/json" },
      keepalive: true,
      credentials: "omit",
    }).catch(() => {});
  }, [pathname]);
  return null;
}
