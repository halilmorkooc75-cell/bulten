"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import styles from "./network-intro.module.css";

const sizes = [3, 6, 9, 7, 4, 1];
const x = (i: number) => 105 + i * 138;
const y = (i: number, j: number) => 225 + (j - (sizes[i]! - 1) / 2) * 37;
const layers = sizes.map((n, i) => Array.from({ length: n }, (_, j) => ({ x: x(i), y: y(i, j) })));

const introKey = "bulten:intro-seen";
let seenInDocument = false;

export function NetworkIntro() {
  const path = usePathname();
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (seenInDocument) return;
    seenInDocument = true;
    try {
      if (sessionStorage.getItem(introKey)) return;
      sessionStorage.setItem(introKey, "1");
    } catch {
      // Depolama kapalıysa bu belge içinde tekrar gösterme.
    }
    // Haber bağlantısıyla başlayan oturumda sonradan açılış oynatma.
    if (path === "/") setVisible(true);
  }, [path]);
  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(() => setVisible(false), 4800);
    return () => clearTimeout(timer);
  }, [visible]);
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
        <svg className={styles.network} viewBox="0 0 900 450" fill="currentColor">
          <defs>
            <pattern id="intro-grid" width="24" height="24" patternUnits="userSpaceOnUse">
              <circle cx="12" cy="12" r="1.2" opacity=".16" />
            </pattern>
          </defs>
          <rect width="900" height="450" fill="url(#intro-grid)" />
          {layers.map((layer, i) =>
            layer.map((p, j) => (
              <g key={i + "-" + j}>
                {layers[i + 1]?.map((q, k) => (
                  <g key={k}>
                    <line x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke="currentColor" opacity=".16" />
                    {(j + k) % 3 === 0 && (
                      <circle r="3.5" opacity="0">
                        <animateMotion
                          path={"M" + p.x + " " + p.y + " L" + q.x + " " + q.y}
                          begin={i * 0.533 + (j % 3) * 0.027 + "s"}
                          dur=".54s"
                        />
                        <animate
                          attributeName="opacity"
                          values="0;1;1;0"
                          keyTimes="0;.06;.94;1"
                          begin={i * 0.533 + (j % 3) * 0.027 + "s"}
                          dur=".54s"
                        />
                      </circle>
                    )}
                  </g>
                ))}
                <circle cx={p.x} cy={p.y} r="7" opacity=".28">
                  <animate
                    attributeName="opacity"
                    from=".28"
                    to="1"
                    begin={i * 0.533 + "s"}
                    dur=".24s"
                    fill="freeze"
                  />
                  <animate attributeName="r" values="7;13;7" begin={i * 0.533 + "s"} dur=".45s" />
                </circle>
              </g>
            )),
          )}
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
