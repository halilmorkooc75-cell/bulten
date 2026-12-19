"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { INTRO_STORAGE_KEY } from "./intro-script";
import styles from "./logo-hero.module.css";

// "Bulten." logo yazısı (public/logo-yazi.svg); renk temadan gelsin diye satır içi.
const letters: [string, string][] = [
  [
    "translate(0 0)",
    "M600 189Q600 133 572.5 90.5Q545 48 493.0 24.0Q441 0 370 0H69V698H357Q428 698 479.5 675.0Q531 652 557.5 611.0Q584 570 584 518Q584 457 551.5 416.0Q519 375 465 358Q524 347 562.0 299.0Q600 251 600 189ZM209 410H337Q387 410 414.0 432.5Q441 455 441 497Q441 539 414.0 562.0Q387 585 337 585H209ZM458 206Q458 251 428.0 276.5Q398 302 347 302H209V114H350Q401 114 429.5 138.0Q458 162 458 206Z",
  ],
  [
    "translate(643 0)",
    "M592 554V0H451V70Q424 34 380.5 13.5Q337 -7 286 -7Q221 -7 171.0 20.5Q121 48 92.5 101.5Q64 155 64 229V554H204V249Q204 183 237.0 147.5Q270 112 327 112Q385 112 418.0 147.5Q451 183 451 249V554Z",
  ],
  ["translate(1304 0)", "M209 740V0H69V740Z"],
  [
    "translate(1582 0)",
    "M232 439V171Q232 143 245.5 130.5Q259 118 291 118H356V0H268Q91 0 91 172V439H25V554H91V691H232V554H356V439Z",
  ],
  [
    "translate(1970 0)",
    "M580 235H175Q180 175 217.0 141.0Q254 107 308 107Q386 107 419 174H570Q546 94 478.0 42.5Q410 -9 311 -9Q231 -9 167.5 26.5Q104 62 68.5 127.0Q33 192 33 277Q33 363 68.0 428.0Q103 493 166.0 528.0Q229 563 311 563Q390 563 452.5 529.0Q515 495 549.5 432.5Q584 370 584 289Q584 259 580 235ZM439 329Q438 383 400.0 415.5Q362 448 307 448Q255 448 219.5 416.5Q184 385 176 329Z",
  ],
  [
    "translate(2587 0)",
    "M597 325V0H457V306Q457 372 424.0 407.5Q391 443 334 443Q276 443 242.5 407.5Q209 372 209 306V0H69V554H209V485Q237 521 280.5 541.5Q324 562 376 562Q475 562 536.0 499.5Q597 437 597 325Z",
  ],
];
const dot = [
  "translate(3248 0)",
  "M44 75Q44 110 68.5 133.5Q93 157 131 157Q168 157 192.0 133.5Q216 110 216 75Q216 40 192.0 16.5Q168 -7 131 -7Q93 -7 68.5 16.5Q44 40 44 75Z",
] as const;

let seenInDocument = false;

/**
 * Sekmenin ilk ana sayfa açılışında ekranı kaplayan giriş: büyük virgül
 * yavaşça belirir, sonra küçülüp "Bulten." yazısının noktasına oturur ve
 * yazı kalır. Sayfanın akışında durur: aşağı kaydırdıkça site gelir.
 * Sunucu da ana sayfada HTML'e koyar; bu sekmede daha önce görüldüyse
 * <head> içindeki betik (intro-script.ts) onu çizilmeden gizler.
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
    <section className={styles.hero} aria-label="Bulten" translate="no">
      <div className={styles.logo}>
        <svg viewBox="-21 -830 3575 929" fill="currentColor" aria-hidden="true">
          <g transform="scale(1,-1)">
            <g className={styles.letters}>
              {letters.map(([t, d]) => (
                <path key={t} transform={t} d={d} />
              ))}
            </g>
            <path className={styles.dot} transform={dot[0]} d={dot[1]} />
          </g>
        </svg>
        <span className={styles.comma} aria-hidden="true" />
      </div>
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
