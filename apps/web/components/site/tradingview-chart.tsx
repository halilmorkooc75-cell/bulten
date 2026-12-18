"use client";

import { useEffect, useRef, useState } from "react";

const WIDGET_SRC = "https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js";

function isDark() {
  return document.documentElement.classList.contains("dark");
}

/**
 * TradingView'in ücretsiz "Advanced Chart" aracı: anlık fiyat, mum grafik,
 * zaman aralıkları ve göstergeler. Araç ziyaretçinin tarayıcısında
 * TradingView'den yüklenir; site koyu temaya geçince yeniden çizilir.
 */
export function TradingViewChart({ symbol }: { symbol: string }) {
  const container = useRef<HTMLDivElement>(null);
  const [dark, setDark] = useState<boolean | null>(null);

  // Temayı izle: <html> üzerindeki .dark sınıfı değişince grafik de değişsin.
  useEffect(() => {
    setDark(isDark());
    const observer = new MutationObserver(() => setDark(isDark()));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const host = container.current;
    if (!host || dark === null) return;
    host.replaceChildren();
    const widget = document.createElement("div");
    widget.className = "tradingview-widget-container__widget";
    // autosize: TradingView yüksekliği bu kutudan alır.
    widget.style.height = "100%";
    widget.style.width = "100%";
    host.appendChild(widget);
    const script = document.createElement("script");
    script.src = WIDGET_SRC;
    script.async = true;
    script.type = "text/javascript";
    script.textContent = JSON.stringify({
      symbol,
      autosize: true,
      interval: "D",
      timezone: "Europe/Istanbul",
      theme: dark ? "dark" : "light",
      style: "1",
      locale: "tr",
      allow_symbol_change: false,
      hide_side_toolbar: true,
      withdateranges: true,
      details: false,
      calendar: false,
      support_host: "https://www.tradingview.com",
    });
    host.appendChild(script);
    return () => host.replaceChildren();
  }, [symbol, dark]);

  return (
    <div className="space-y-1">
      {/* TradingView kendi kutusuna height:100% yazar; yükseklik dıştaki kutudan gelir. */}
      <div className="h-[440px] w-full overflow-hidden rounded-lg ring-1 ring-gray-200">
        <div ref={container} className="tradingview-widget-container h-full w-full" />
      </div>
      <p className="text-right text-xs text-gray-500">
        Grafik:{" "}
        <a
          href={`https://tr.tradingview.com/symbols/${symbol.replace(":", "-")}/`}
          target="_blank"
          rel="noopener"
          className="underline"
        >
          TradingView
        </a>
      </p>
    </div>
  );
}
