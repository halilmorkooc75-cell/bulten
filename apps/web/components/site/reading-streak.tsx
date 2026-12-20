"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  STREAK_BADGES,
  STREAK_EVENT,
  STREAK_STORAGE_KEY,
  currentStreak,
  earnedBadge,
  istanbulDay,
  needsReadingToday,
  nextBadge,
  parseStreak,
  recordReadingDay,
  serializeStreak,
} from "@/lib/site/reading-streak";

function readRaw(): string | null {
  try {
    return localStorage.getItem(STREAK_STORAGE_KEY);
  } catch {
    return null;
  }
}

function subscribe(onChange: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === STREAK_STORAGE_KEY || event.key === null) onChange();
  };
  window.addEventListener(STREAK_EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(STREAK_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

/**
 * Haber sayfası açılınca bugünü okuma serisine ekler. Yalnız bu tarayıcıda
 * saklanır; sunucuya bir şey gönderilmez.
 */
export function StreakRecorder() {
  useEffect(() => {
    const before = parseStreak(readRaw());
    const after = recordReadingDay(before, istanbulDay(new Date()));
    if (after === before) return;
    try {
      localStorage.setItem(STREAK_STORAGE_KEY, serializeStreak(after));
    } catch {
      return; // Gizli sekme vb.: seri tutulamaz.
    }
    window.dispatchEvent(new Event(STREAK_EVENT));
  }, []);
  return null;
}

/** Başlıktaki küçük seri rozeti; tıklanınca ayrıntı ve rozetler açılır. */
export function StreakBadge() {
  const raw = useSyncExternalStore(subscribe, readRaw, () => null);
  const [open, setOpen] = useState(false);
  const [place, setPlace] = useState({ top: 0, left: 0 });
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  // Pencere ekrandan taşmasın: düğmenin altına, ekranın içinde kalacak yere konur.
  function toggle() {
    const rect = button.current?.getBoundingClientRect();
    if (rect) {
      const width = Math.min(288, window.innerWidth - 16);
      setPlace({
        top: rect.bottom + 8,
        left: Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8)),
      });
    }
    setOpen((v) => !v);
  }

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (
        event instanceof KeyboardEvent
          ? event.key === "Escape"
          : !box.current?.contains(event.target as Node)
      )
        setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    const shut = () => setOpen(false);
    window.addEventListener("resize", shut);
    window.addEventListener("scroll", shut, { passive: true });
    return () => {
      window.removeEventListener("resize", shut);
      window.removeEventListener("scroll", shut);
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const streak = parseStreak(raw);
  const today = istanbulDay(new Date());
  const days = currentStreak(streak, today);
  if (days < 1) return null;

  const badge = earnedBadge(days);
  const next = nextBadge(days);
  const pending = needsReadingToday(streak, today);
  const label = `Okuma serisi: üst üste ${days} gün${pending ? " (bugün bir haber okursan devam eder)" : ""}`;

  function reset() {
    try {
      localStorage.removeItem(STREAK_STORAGE_KEY);
    } catch {
      // Silinemezse bir şey yapılamaz.
    }
    setOpen(false);
    window.dispatchEvent(new Event(STREAK_EVENT));
  }

  return (
    <div ref={box} className="shrink-0">
      <button
        type="button"
        ref={button}
        onClick={toggle}
        aria-expanded={open}
        aria-label={label}
        title={label}
        className={`inline-flex h-8 items-center gap-1 rounded-md px-2 text-sm font-semibold ring-1 hover:ring-amber-700 ${
          pending
            ? "bg-gray-50 text-gray-600 ring-gray-200"
            : "bg-amber-50 text-amber-900 ring-amber-200 dark:bg-amber-950 dark:text-amber-200 dark:ring-amber-800"
        }`}
      >
        <span aria-hidden="true">{badge?.icon ?? "🔥"}</span>
        {days}
      </button>
      {open && (
        <div
          role="dialog"
          aria-label="Okuma serisi"
          style={{ top: place.top, left: place.left, width: "min(18rem, calc(100vw - 1rem))" }}
          className="fixed z-30 space-y-3 rounded-lg border border-gray-200 bg-white p-4 text-sm text-gray-700 shadow-lg"
        >
          <p className="text-base font-bold text-gray-950">🔥 {days} gün üst üste okudun</p>
          <p>
            {pending
              ? "Bugün henüz haber okumadın. Bir haber açarsan serin devam eder."
              : "Bugünkü okuman sayıldı. Yarın da bir haber aç, seri uzasın."}
          </p>
          <p className="text-gray-500">En uzun serin: {Math.max(streak.best, days)} gün</p>
          <ul className="space-y-1">
            {STREAK_BADGES.map((b) => {
              const won = Math.max(streak.best, days) >= b.days;
              return (
                <li key={b.days} className={won ? "text-gray-950" : "text-gray-400"}>
                  <span aria-hidden="true" className={won ? "" : "grayscale"}>
                    {b.icon}
                  </span>{" "}
                  {b.name} <span className="text-gray-500">({b.days} gün)</span>
                  {won && <span className="sr-only"> kazanıldı</span>}
                </li>
              );
            })}
          </ul>
          {next && (
            <p className="text-gray-500">
              {next.name} rozetine {next.days - days} gün kaldı.
            </p>
          )}
          <p className="border-t border-gray-200 pt-3 text-xs text-gray-500">
            Seri yalnız bu tarayıcıda tutulur, sunucumuza gönderilmez. Hangi haberi okuduğun
            kaydedilmez.{" "}
            <button type="button" onClick={reset} className="font-semibold text-blue-700 underline">
              Seriyi sil
            </button>
          </p>
        </div>
      )}
    </div>
  );
}
