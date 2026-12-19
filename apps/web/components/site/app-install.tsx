"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";

/**
 * Siteyi telefona uygulama gibi kurma ve "Çok önemli" haber bildirimleri.
 * Service worker yalnızca bildirimleri gösterir; sayfaları önbelleğe almaz.
 */

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

// Android/Chrome'un "yükle" olayı sayfa açılır açılmaz gelir; düğme sonra
// görünse bile kullanılabilsin diye burada saklanır.
let installEvent: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

function useInstallEvent() {
  return useSyncExternalStore(
    subscribe,
    () => installEvent,
    () => null,
  );
}

type Platform = "ios" | "android" | "other";

interface Environment {
  platform: Platform;
  standalone: boolean;
  pushSupported: boolean;
}

function detectEnvironment(): Environment {
  const ua = navigator.userAgent;
  const ios =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return {
    platform: ios ? "ios" : /Android/i.test(ua) ? "android" : "other",
    standalone,
    pushSupported:
      "serviceWorker" in navigator && "PushManager" in window && "Notification" in window,
  };
}

function useEnvironment(): Environment | null {
  const [env, setEnv] = useState<Environment | null>(null);
  useEffect(() => {
    // Tarayıcı bilgisi yalnızca istemcide okunabilir.
    setEnv(detectEnvironment());
  }, []);
  return env;
}

/** Site düzenine bir kez eklenir: service worker'ı kaydeder, "yükle" olayını yakalar. */
export function PwaSetup() {
  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      installEvent = event as InstallPromptEvent;
      notify();
    };
    const onInstalled = () => {
      installEvent = null;
      notify();
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/", updateViaCache: "none" })
        .catch(() => {});
    }
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);
  return null;
}

async function promptInstall(): Promise<boolean> {
  const event = installEvent;
  if (!event) return false;
  await event.prompt();
  const choice = await event.userChoice;
  installEvent = null;
  notify();
  return choice.outcome === "accepted";
}

const BANNER_KEY = "bulten-kur-gizle";

/** Ana sayfada, telefonda ve site henüz kurulmamışsa görünen küçük kurulum şeridi. */
export function InstallBanner() {
  const env = useEnvironment();
  const event = useInstallEvent();
  const pathname = usePathname();
  const [hidden, setHidden] = useState(true);
  useEffect(() => {
    let dismissed = false;
    try {
      dismissed = localStorage.getItem(BANNER_KEY) === "1";
    } catch {
      // Tarayıcı belleği kapalıysa şerit yine gösterilir.
    }
    setHidden(dismissed);
  }, []);

  if (!env || hidden || env.standalone || env.platform === "other" || pathname !== "/") return null;

  const dismiss = () => {
    setHidden(true);
    try {
      localStorage.setItem(BANNER_KEY, "1");
    } catch {
      // önemsiz
    }
  };

  return (
    <div className="mb-6 flex items-center gap-3 rounded-xl bg-blue-50 p-3 text-sm text-gray-800 ring-1 ring-blue-200">
      <img src="/icon-192.png" alt="" width={40} height={40} className="h-10 w-10 rounded-lg" />
      <p className="flex-1">
        <strong>Bülten&apos;i telefonuna kur.</strong> Uygulama gibi açılsın, çok önemli haberlerde
        bildirim al.
      </p>
      {event ? (
        <button
          type="button"
          onClick={() => void promptInstall()}
          className="rounded-md bg-blue-600 px-3 py-1.5 font-semibold text-white hover:bg-blue-500"
        >
          Kur
        </button>
      ) : (
        <Link
          href="/uygulama"
          className="rounded-md bg-blue-600 px-3 py-1.5 font-semibold text-white hover:bg-blue-500"
        >
          Nasıl?
        </Link>
      )}
      <button
        type="button"
        onClick={dismiss}
        aria-label="Kapat"
        className="rounded-md px-2 py-1 text-lg leading-none text-gray-500 hover:text-gray-900"
      >
        ×
      </button>
    </div>
  );
}

/** /uygulama sayfasındaki kurulum bölümü: düğme ya da cihaza göre adımlar. */
export function InstallSection() {
  const env = useEnvironment();
  const event = useInstallEvent();
  const [installed, setInstalled] = useState(false);

  if (!env) return <p className="text-gray-500">Yükleniyor…</p>;
  if (env.standalone || installed) {
    return (
      <p className="rounded-lg bg-green-50 p-3 text-green-900 ring-1 ring-green-200">
        Bülten bu cihazda uygulama olarak açık. Ana ekranınızdaki &quot;B.&quot; simgesiyle
        açabilirsiniz.
      </p>
    );
  }
  return (
    <div className="space-y-3">
      {event && (
        <button
          type="button"
          onClick={async () => setInstalled(await promptInstall())}
          className="rounded-md bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-500"
        >
          Bülten&apos;i kur
        </button>
      )}
      {env.platform === "ios" ? (
        <ol className="list-decimal space-y-1 pl-5">
          <li>Bu sayfayı Safari&apos;de açın.</li>
          <li>
            Alttaki <strong>Paylaş</strong> düğmesine (yukarı ok olan kare) dokunun.
          </li>
          <li>
            <strong>Ana Ekrana Ekle</strong>&apos;yi seçip <strong>Ekle</strong>&apos;ye dokunun.
          </li>
        </ol>
      ) : (
        !event && (
          <ol className="list-decimal space-y-1 pl-5">
            <li>Bu sayfayı Chrome, Edge ya da Samsung Internet&apos;te açın.</li>
            <li>
              Sağ üstteki <strong>⋮</strong> menüsüne dokunun.
            </li>
            <li>
              <strong>Uygulamayı yükle</strong> ya da <strong>Ana ekrana ekle</strong>&apos;yi
              seçin.
            </li>
          </ol>
        )
      )}
    </div>
  );
}

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4))
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  const raw = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("zaman aşımı")), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

type PushState = "loading" | "unsupported" | "ios-install" | "denied" | "off" | "on";

async function currentSubscription(): Promise<PushSubscription | null> {
  const registration = await navigator.serviceWorker.getRegistration("/");
  return (await registration?.pushManager.getSubscription()) ?? null;
}

/** "Çok önemli" haber bildirimlerini açıp kapatan düğme. */
export function PushToggle() {
  const env = useEnvironment();
  const [state, setState] = useState<PushState>("loading");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!env) return;
    let cancelled = false;
    (async () => {
      let next: PushState;
      if (!env.pushSupported) {
        // iPhone'da bildirim yalnızca ana ekrana eklenmiş uygulamada çalışır.
        next = env.platform === "ios" && !env.standalone ? "ios-install" : "unsupported";
      } else if (Notification.permission === "denied") {
        next = "denied";
      } else {
        next = (await currentSubscription().catch(() => null)) ? "on" : "off";
      }
      if (!cancelled) setState(next);
    })();
    return () => {
      cancelled = true;
    };
  }, [env]);

  async function enable() {
    setBusy(true);
    setError(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "denied" : "off");
        return;
      }
      const keyResponse = await fetch("/api/bildirim", { cache: "no-store" });
      if (!keyResponse.ok) throw new Error("anahtar");
      const { publicKey } = (await keyResponse.json()) as { publicKey: string };
      const registration =
        (await navigator.serviceWorker.getRegistration("/")) ??
        (await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }));
      await navigator.serviceWorker.ready;
      // Tarayıcının push servisine ulaşılamazsa düğme sonsuza dek "Açılıyor…" kalmasın.
      const subscription = await withTimeout(
        (async () =>
          (await registration.pushManager.getSubscription()) ??
          (await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(publicKey),
          })))(),
        20_000,
      );
      const response = await fetch("/api/bildirim", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(subscription.toJSON()),
      });
      if (!response.ok) {
        await subscription.unsubscribe().catch(() => {});
        throw new Error("kayit");
      }
      setState("on");
    } catch {
      setError("Bildirimler şu an açılamadı. Biraz sonra yeniden deneyin.");
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    setError(null);
    try {
      const subscription = await currentSubscription();
      if (subscription) {
        await fetch("/api/bildirim", {
          method: "DELETE",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ endpoint: subscription.endpoint }),
        }).catch(() => {});
        await subscription.unsubscribe();
      }
      setState("off");
    } catch {
      setError("Bildirimler kapatılamadı. Tarayıcı ayarlarından da kapatabilirsiniz.");
    } finally {
      setBusy(false);
    }
  }

  if (state === "loading") return <p className="text-gray-500">Yükleniyor…</p>;
  if (state === "unsupported") {
    return (
      <p className="text-gray-600">
        Bu tarayıcı bildirimleri desteklemiyor. Chrome, Edge, Firefox ya da Safari&apos;nin güncel
        sürümünü deneyin.
      </p>
    );
  }
  if (state === "ios-install") {
    return (
      <p className="text-gray-600">
        iPhone ve iPad&apos;de bildirimler yalnızca Bülten ana ekrana eklendiğinde çalışır. Önce
        yukarıdaki adımlarla kurun, sonra ana ekrandaki &quot;B.&quot; simgesinden açıp bu sayfaya
        dönün.
      </p>
    );
  }
  if (state === "denied") {
    return (
      <p className="text-gray-600">
        Bu cihazda Bülten bildirimleri engellenmiş. Açmak için tarayıcının ya da telefonun
        ayarlarında site bildirimlerine izin verin, sonra sayfayı yenileyin.
      </p>
    );
  }
  return (
    <div className="space-y-2">
      {state === "on" ? (
        <>
          <p className="rounded-lg bg-green-50 p-3 text-green-900 ring-1 ring-green-200">
            Bildirimler açık. Çok önemli bir haber çıktığında bu cihaza bildirim gelecek.
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() => void disable()}
            className="rounded-md px-4 py-2 font-semibold text-gray-700 ring-1 ring-gray-300 hover:ring-gray-500 disabled:opacity-60"
          >
            {busy ? "Kapatılıyor…" : "Bildirimleri kapat"}
          </button>
        </>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={() => void enable()}
          className="rounded-md bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-500 disabled:opacity-60"
        >
          {busy ? "Açılıyor…" : "Bildirimleri aç"}
        </button>
      )}
      {error && <p className="text-sm text-red-700">{error}</p>}
    </div>
  );
}
