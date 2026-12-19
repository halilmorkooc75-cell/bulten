"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { INTRO_STORAGE_KEY } from "./intro-script";
import styles from "./logo-hero.module.css";

let seenInDocument = false;

/**
 * Sekmenin ilk ana sayfa açılışında ekranı kaplayan büyük virgül logosu.
 * Sayfanın akışında durur: aşağı kaydırdıkça site gelir. Sunucu da ana
 * sayfada HTML'e koyar; bu sekmede daha önce görüldüyse <head> içindeki
 * betik (intro-script.ts) onu çizilmeden gizler.
 */
export function LogoHero() {
  const path = usePathname();
  const [visible, setVisible] = useState(() => !seenInDocument && path === "/");
  useEffect(() => {
    if (seenInDocument) return;
    seenInDocument = true;
    let seen = document.documentElement.classList.contains("intro-seen");
    try {
      seen ||= !!sessionStorage.getItem(INTRO_STORAGE_KEY);
      sessionStorage.setItem(INTRO_STORAGE_KEY, "1");
    } catch {
      // Depolama kapalıysa bu belge içinde tekrar gösterme.
    }
    if (seen) setVisible(false);
  }, []);
  // Haber bağlantısıyla başlayan oturumda sonradan gösterme.
  if (!visible || path !== "/") return null;
  return (
    <section className={styles.hero} aria-label="Bulten">
      <span className={styles.comma} aria-hidden="true" />
      <button
        type="button"
        className={styles.down}
        onClick={(e) =>
          e.currentTarget.parentElement?.nextElementSibling?.scrollIntoView({ behavior: "smooth" })
        }
      >
        <span className="copy-tr">Haberlere in</span>
        <span className="copy-en">Go to news</span>
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
          <path
            d="M6 9l6 6 6-6"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
    </section>
  );
}
