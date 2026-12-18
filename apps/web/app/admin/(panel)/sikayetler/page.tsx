import Link from "next/link";
import { SubmitButton } from "@/components/admin/submit-button";
import { formatDate, STORY_STATUS_LABELS } from "@/components/admin/labels";
import type { StoryStatus } from "@/lib/admin/stories";
import { getDb } from "@/lib/db";
import { listReportedStories, REPORT_REASONS, type ReportedStory } from "@/lib/reports";
import { resolveReportsAction } from "../actions";

export const metadata = { title: "Şikayetler" };

const VIEWS = { open: "Bekleyen", closed: "Kapatılan" } as const;

const DECISION_LABELS: Record<string, string> = {
  removed: "Haber kaldırıldı",
  dismissed: "Yersiz bulundu",
};

function reasonLabel(reason: string): string {
  return REPORT_REASONS[reason as keyof typeof REPORT_REASONS] ?? reason;
}

async function load(view: "open" | "closed"): Promise<ReportedStory[] | null> {
  try {
    return await listReportedStories(getDb(), view);
  } catch (error) {
    // Şema güncellemesi (worker turu) henüz uygulanmadıysa tablo yoktur.
    console.error("[sikayet] liste okunamadı", error);
    return null;
  }
}

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ gorunum?: string }>;
}) {
  const view = (await searchParams).gorunum === "kapali" ? "closed" : "open";
  const items = await load(view);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        {(Object.keys(VIEWS) as (keyof typeof VIEWS)[]).map((key) => (
          <Link
            key={key}
            href={key === "open" ? "/admin/sikayetler" : "/admin/sikayetler?gorunum=kapali"}
            className={`rounded-full px-3 py-1 text-sm ${
              key === view
                ? "bg-gray-900 text-white"
                : "bg-white text-gray-700 ring-1 ring-gray-200"
            }`}
          >
            {VIEWS[key]}
          </Link>
        ))}
      </div>
      <p className="mt-3 text-sm text-gray-600">
        Ziyaretçilerin haber sayfasındaki &quot;Bu haberi şikayet et&quot; bağlantısıyla gönderdiği
        bildirimler. &quot;Yayından kaldır&quot; haberi siteden çeker (gelen kutusunda
        Reddedildi&apos;ye geçer, oradan geri alınabilir).
      </p>

      {items === null ? (
        <p className="mt-12 text-center text-gray-500">
          Şikayetler henüz okunamıyor: veritabanı güncellemesi bir sonraki worker turunda
          uygulanacak.
        </p>
      ) : items.length === 0 ? (
        <p className="mt-12 text-center text-gray-500">
          {view === "open" ? "Bekleyen şikayet yok." : "Kapatılmış şikayet yok."}
        </p>
      ) : (
        <ul className="mt-6 space-y-4">
          {items.map((item) => {
            const reasons = new Map<string, number>();
            for (const r of item.reports) reasons.set(r.reason, (reasons.get(r.reason) ?? 0) + 1);
            const live = item.storyStatus === "approved" || item.storyStatus === "published";
            return (
              <li key={item.storyId} className="rounded-lg bg-white p-4 ring-1 ring-gray-200">
                <div className="flex flex-wrap items-start gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <Link
                        href={`/admin/hikaye/${item.storyId}`}
                        className="font-medium hover:underline"
                      >
                        {item.title}
                      </Link>
                      <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700 ring-1 ring-red-200">
                        {item.reportCount} şikayet
                      </span>
                      <span className="text-xs text-gray-500">
                        {STORY_STATUS_LABELS[item.storyStatus as StoryStatus] ?? item.storyStatus}
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2 text-xs">
                      {[...reasons].map(([reason, n]) => (
                        <span key={reason} className="rounded bg-gray-100 px-1.5 py-0.5">
                          {reasonLabel(reason)} {n > 1 && `×${n}`}
                        </span>
                      ))}
                      {live && item.slug && (
                        <a
                          href={`/haber/${item.slug}`}
                          target="_blank"
                          rel="noopener"
                          className="text-gray-600 underline"
                        >
                          Sitede gör
                        </a>
                      )}
                    </div>
                  </div>
                  {view === "open" && (
                    <form className="flex shrink-0 gap-2">
                      {live && (
                        <SubmitButton
                          variant="danger"
                          formAction={resolveReportsAction.bind(null, item.storyId, "removed")}
                        >
                          Yayından kaldır
                        </SubmitButton>
                      )}
                      <SubmitButton
                        variant="secondary"
                        formAction={resolveReportsAction.bind(null, item.storyId, "dismissed")}
                      >
                        {live ? "Yersiz, haberi tut" : "Kapat"}
                      </SubmitButton>
                    </form>
                  )}
                </div>
                <ul className="mt-3 space-y-1.5 border-t border-gray-100 pt-3 text-sm">
                  {item.reports.map((r) => (
                    <li key={r.id} className="flex flex-wrap gap-x-2 text-gray-700">
                      <span className="text-xs text-gray-500">{formatDate(r.createdAt)}</span>
                      <span className="font-medium">{reasonLabel(r.reason)}</span>
                      {r.byMember && <span className="text-xs text-gray-500">(üye)</span>}
                      {DECISION_LABELS[r.status] && (
                        <span className="text-xs text-gray-500">· {DECISION_LABELS[r.status]}</span>
                      )}
                      {r.note && <span className="w-full text-gray-600">“{r.note}”</span>}
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
