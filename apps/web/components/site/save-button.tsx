"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

/**
 * Sayfadaki bütün "Kaydet" düğmelerinin paylaştığı durum: üyenin kaydettiği
 * haberler bir kez sorulur, bir düğmede yapılan değişiklik hepsine yansır.
 */
type SavedState = {
  status: "idle" | "loading" | "ready" | "error";
  member: boolean;
  ids: Set<string>;
};

let state: SavedState = { status: "idle", member: false, ids: new Set() };
const listeners = new Set<() => void>();

function setState(next: SavedState) {
  state = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const serverState: SavedState = { status: "idle", member: false, ids: new Set() };

function load() {
  if (state.status !== "idle") return;
  setState({ ...state, status: "loading" });
  fetch("/api/kaydet", { cache: "no-store" })
    .then((response) => (response.ok ? response.json() : Promise.reject(response.status)))
    .then((data: { member: boolean; ids: string[] }) =>
      setState({ status: "ready", member: data.member, ids: new Set(data.ids) }),
    )
    .catch(() => setState({ ...state, status: "error" }));
}

function BookmarkIcon({ filled, size }: { filled: boolean; size: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={`${size} stroke-current ${filled ? "fill-current" : "fill-none"}`}
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4.5L5 21V4a1 1 0 0 1 1-1Z" />
    </svg>
  );
}

/**
 * Haberi "sonra oku" listesine ekleyen düğme. Giriş yapmamış ziyaretçiyi
 * giriş sayfasına götürür; kaydedilenler Hesabım'da listelenir.
 */
export function SaveButton({ storyId, compact = false }: { storyId: string; compact?: boolean }) {
  const current = useSyncExternalStore(
    subscribe,
    () => state,
    () => serverState,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(load, []);

  // Kaydetme kullanılamıyorsa (ör. veritabanı hazır değil) düğme hiç görünmez.
  if (current.status === "error") return null;

  const saved = current.ids.has(storyId);
  const label = saved ? "Kaydedildi" : "Kaydet";
  const hint = saved ? "Kaydedilenlerden çıkar" : "Sonra okumak için kaydet";

  async function toggle() {
    if (current.status !== "ready") return;
    if (!current.member) {
      const back = window.location.pathname + window.location.search;
      window.location.href = `/giris?sonra=${encodeURIComponent(back)}`;
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/kaydet", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ storyId, save: !saved }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        saved?: boolean;
        error?: string;
      };
      if (!response.ok) {
        setError(data.error ?? "Kaydedilemedi. Tekrar deneyin.");
        return;
      }
      const ids = new Set(state.ids);
      if (data.saved) ids.add(storyId);
      else ids.delete(storyId);
      setState({ ...state, ids });
    } catch {
      setError("Bağlantı kurulamadı. Tekrar deneyin.");
    } finally {
      setBusy(false);
    }
  }

  const base = saved
    ? "bg-amber-50 text-amber-900 ring-amber-900/30"
    : "text-gray-700 ring-gray-300 hover:bg-gray-50";

  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        onClick={toggle}
        disabled={busy || current.status !== "ready"}
        aria-pressed={saved}
        title={hint}
        className={`inline-flex items-center gap-1.5 rounded-md ring-1 disabled:opacity-60 ${base} ${compact ? "px-2 py-1 text-xs" : "px-3 py-1.5 text-sm font-semibold"}`}
      >
        <BookmarkIcon filled={saved} size={compact ? "h-3.5 w-3.5" : "h-4 w-4"} />
        <span>{label}</span>
      </button>
      {error && (
        <span role="alert" className="text-xs text-red-700">
          {error}
        </span>
      )}
    </span>
  );
}
