"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { usePathname } from "next/navigation";
import { INTRO_STORAGE_KEY } from "./intro-script";
import styles from "./network-intro.module.css";

const sizes = [3, 6, 9, 7, 4, 1];
const x = (i: number) => 105 + i * 138;
const y = (i: number, j: number) => 225 + (j - (sizes[i]! - 1) / 2) * 37;
const layers = sizes.map((n, i) => Array.from({ length: n }, (_, j) => ({ x: x(i), y: y(i, j) })));
const step = 0.533;

// Düğümler ve akan noktalar SVG içinde değil, ayrı HTML katmanında çizilir:
// yalnızca transform/opacity ile canlandıkları için tarayıcı onları ekran
// kartında oynatır, sayfa yüklenirken JavaScript meşgul olsa bile takılmaz.
const at = (p: { x: number; y: number }) => ({ left: p.x / 9 + "%", top: p.y / 4.5 + "%" });
const nodes = layers.flatMap((layer, i) =>
  layer.map((p, j) => ({ key: i + "-" + j, style: { ...at(p), "--d": i * step + "s" } })),
);
const pulses = layers.flatMap((layer, i) =>
  layer.flatMap((p, j) =>
    (layers[i + 1] ?? []).flatMap((q, k) =>
      (j + k) % 3 === 0
        ? [
            {
              key: i + "-" + j + "-" + k,
              style: {
                ...at(p),
                "--dx": (q.x - p.x) / 9 + "cqw",
                "--dy": (q.y - p.y) / 9 + "cqw",
                "--d": i * step + (j % 3) * 0.027 + "s",
              },
            },
          ]
        : [],
    ),
  ),
);

let seenInDocument = false;

export function NetworkIntro() {
  const path = usePathname();
  // Sunucu da ana sayfada katmanı HTML'e koyar; böylece animasyon sayfa
  // ilk çizildiği anda başlar, JavaScript yüklenmesini beklemez.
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
  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(() => setVisible(false), 4800);
    return () => clearTimeout(timer);
  }, [visible]);
  // Haber bağlantısıyla başlayan oturumda sonradan açılış oynatma.
  if (!visible || path !== "/") return null;
  return (
    <div
      className={styles.overlay}
      aria-hidden="true"
      translate="no"
      onAnimationEnd={(e) => {
        if (e.target === e.currentTarget) setVisible(false);
      }}
    >
      <div className={styles.stage}>
        <div className={styles.network}>
          <svg viewBox="0 0 900 450" fill="currentColor">
            <defs>
              <pattern id="intro-grid" width="24" height="24" patternUnits="userSpaceOnUse">
                <circle cx="12" cy="12" r="1.2" opacity=".16" />
              </pattern>
            </defs>
            <rect width="900" height="450" fill="url(#intro-grid)" />
            <g stroke="currentColor" opacity=".16">
              {layers.map((layer, i) =>
                layer.map((p, j) =>
                  layers[i + 1]?.map((q, k) => (
                    <line key={i + "-" + j + "-" + k} x1={p.x} y1={p.y} x2={q.x} y2={q.y} />
                  )),
                ),
              )}
            </g>
            <g fontSize="20" textAnchor="middle" fontWeight="600">
              <text x="105" y="337" className="copy-tr">
                Girdi
              </text>
              <text x="105" y="337" className="copy-en">
                Input
              </text>
              <text x="795" y="295" className="copy-tr">
                Çıktı
              </text>
              <text x="795" y="295" className="copy-en">
                Output
              </text>
            </g>
          </svg>
          {pulses.map((p) => (
            <span key={p.key} className={styles.pulse} style={p.style as CSSProperties} />
          ))}
          {nodes.map((n) => (
            <span key={n.key} className={styles.node} style={n.style as CSSProperties} />
          ))}
        </div>
        <div className={styles.brand}>
          <img src="/logo-yazi.svg" alt="" width="286" height="74" className="dark:hidden" />
          <img
            src="/logo-yazi-beyaz.svg"
            alt=""
            width="286"
            height="74"
            className="hidden dark:block"
          />
        </div>
      </div>
    </div>
  );
}
