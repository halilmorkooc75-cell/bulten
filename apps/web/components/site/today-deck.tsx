"use client";

import { Children, useCallback, useEffect, useRef, useState, type ReactNode } from "react";

/**
 * "5 dakikada bugün" kartları: yan yana dizilmiş, parmakla kaydırılan ya da
 * düğmelerle/ok tuşlarıyla geçilen tam genişlikte kartlar. Kaydırma tarayıcının
 * kendi "scroll-snap" özelliğiyle yapılır; JavaScript yalnız hangi kartta
 * olunduğunu izler ve düğmeleri çalıştırır.
 */
export function TodayDeck({
  children,
  labels,
  storyCount,
}: {
  children: ReactNode;
  labels: string[];
  /** Haber kartı sayısı; sondaki "Bitti" kartı sayaca girmez. */
  storyCount: number;
}) {
  const slides = Children.toArray(children);
  const trackRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  const goTo = useCallback((index: number) => {
    const track = trackRef.current;
    if (!track) return;
    const target = track.children[index] as HTMLElement | undefined;
    if (!target) return;
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Uzun kartta alttaki düğmeye basılınca yeni kartın başı görünsün.
    const top = track.getBoundingClientRect().top;
    if (top < 0) window.scrollBy({ top: top - 80, behavior: smooth ? "smooth" : "auto" });
    track.scrollTo({
      left: target.offsetLeft - track.offsetLeft,
      behavior: smooth ? "smooth" : "auto",
    });
  }, []);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const update = () => {
      const width = track.clientWidth || 1;
      setActive(Math.min(slides.length - 1, Math.max(0, Math.round(track.scrollLeft / width))));
    };
    update();
    track.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      track.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [slides.length]);

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      goTo(Math.min(active + 1, slides.length - 1));
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      goTo(Math.max(active - 1, 0));
    }
  };

  const last = slides.length - 1;
  return (
    <section aria-roledescription="kaydırmalı kartlar" aria-label="Günün en önemli haberleri">
      <div className="mb-3 flex items-center gap-3">
        <div className="flex flex-1 gap-1.5" aria-hidden="true">
          {slides.map((_, i) => (
            <span
              key={i}
              className={`h-1.5 flex-1 rounded-full transition-colors ${i <= active ? "bg-blue-600" : "bg-gray-200"}`}
            />
          ))}
        </div>
        <p className="text-sm tabular-nums text-gray-600" aria-live="polite">
          {active < storyCount ? `${active + 1} / ${storyCount}` : "Bitti"}
        </p>
      </div>
      <div
        ref={trackRef}
        tabIndex={0}
        onKeyDown={onKeyDown}
        className="today-track flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        style={{ scrollbarWidth: "none" }}
      >
        {slides.map((slide, i) => (
          <div
            key={i}
            role="group"
            aria-roledescription="kart"
            aria-label={`${i + 1} / ${slides.length}: ${labels[i] ?? ""}`}
            className="w-full shrink-0 snap-start snap-always"
          >
            {slide}
          </div>
        ))}
      </div>
      <div className="mt-4 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => goTo(active - 1)}
          disabled={active === 0}
          className="rounded-md px-4 py-2 text-sm font-semibold text-gray-700 ring-1 ring-gray-300 hover:ring-blue-600 disabled:opacity-40 disabled:hover:ring-gray-300"
        >
          ← Önceki
        </button>
        <div className="flex gap-2">
          {slides.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => goTo(i)}
              aria-label={`${i + 1}. karta git`}
              aria-current={i === active ? "true" : undefined}
              className={`h-2.5 w-2.5 rounded-full ${i === active ? "bg-blue-600" : "bg-gray-300 hover:bg-gray-400"}`}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={() => goTo(active + 1)}
          disabled={active === last}
          className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-40 disabled:hover:bg-blue-600"
        >
          Sonraki →
        </button>
      </div>
      <style>{`.today-track::-webkit-scrollbar{display:none}`}</style>
    </section>
  );
}
