import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { IssueDetailsForm } from "@/components/admin/issue-details-form";
import { formatDate, ISSUE_STATUS_LABELS } from "@/components/admin/labels";
import { SubmitButton } from "@/components/admin/submit-button";
import { getIssue, getIssueStats, listCandidateStories } from "@/lib/admin/issues";
import { requireAdmin } from "@/lib/auth/session";
import { countActiveSubscribers } from "@/lib/admin/subscribers";
import { getDb } from "@/lib/db";
import {
  addToIssue,
  cancelSchedule,
  draftIntro,
  moveInIssue,
  removeFromIssue,
  saveIssue,
  scheduleSend,
  sendTest,
} from "../../actions";

const ERRORS: Record<string, string> = {
  onay: "Hemen göndermek için onay kutusunu işaretleyin.",
  zaman: "Önce gönderim zamanını girip bülteni kaydedin.",
  gecmis: 'Kayıtlı gönderim zamanı geçmişte. Yeni bir zaman girin ya da "Şimdi gönder"i kullanın.',
  zamanlanamadi: "Bülten zamanlanamadı. En az bir haber ekli olmalı ve bülten taslak olmalı.",
  basladi: "Gönderim başladığı için zamanlama iptal edilemedi.",
};

export const metadata = { title: "Bülten" };

/** <input type="datetime-local"> için Türkiye saatiyle "YYYY-MM-DDTHH:mm". */
const localFormat = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Istanbul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});
function toLocalInput(date: Date | null): string {
  return date ? localFormat.format(date).replace(" ", "T") : "";
}

export default async function IssuePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    taslak?: string;
    kaydedildi?: string;
    zamanlandi?: string;
    test?: string;
    hata?: string;
  }>;
}) {
  const { id } = await params;
  const { taslak, kaydedildi, zamanlandi, test, hata } = await searchParams;
  if (!z.uuid().safeParse(id).success) notFound();

  const db = getDb();
  const [issue, candidates, stats] = await Promise.all([
    getIssue(db, id),
    listCandidateStories(db),
    getIssueStats(db, id),
  ]);
  if (!issue) notFound();
  const admin = await requireAdmin();
  const activeSubscribers = await countActiveSubscribers(db);
  const readOnly = issue.status === "sending" || issue.status === "sent";
  const hasIntro = Boolean(issue.intro?.trim());

  return (
    <div className="space-y-8">
      <div className="flex items-center gap-3">
        <Link href="/admin/bultenler" className="text-sm text-gray-500 hover:underline">
          ← Bültenler
        </Link>
        <h1 className="text-xl font-semibold">#{issue.number}</h1>
        <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-sm">
          {ISSUE_STATUS_LABELS[issue.status]}
        </span>
        {issue.sentAt && (
          <span className="text-sm text-gray-500">gönderildi {formatDate(issue.sentAt)}</span>
        )}
      </div>

      {hata && ERRORS[hata] && (
        <p className="rounded-md bg-red-50 p-3 text-sm text-red-900">{ERRORS[hata]}</p>
      )}
      {test && (
        <p className="rounded-md bg-blue-50 p-3 text-sm text-blue-900">
          Test e-postası {admin.email} adresine gönderiliyor. Birkaç saniye içinde gelir.
        </p>
      )}
      {zamanlandi && issue.status === "scheduled" && (
        <p className="rounded-md bg-green-50 p-3 text-sm text-green-900">
          Bülten {formatDate(issue.scheduledFor)} için zamanlandı.
        </p>
      )}

      <section className="space-y-4 rounded-lg bg-white p-6 ring-1 ring-gray-200">
        <h2 className="font-semibold">Gönderim</h2>
        {issue.status === "draft" && (
          <div className="flex flex-wrap items-start gap-6">
            <form action={scheduleSend.bind(null, issue.id)} className="space-y-2">
              <input type="hidden" name="mode" value="zamanla" />
              <SubmitButton>Kayıtlı zamana zamanla</SubmitButton>
              <p className="text-xs text-gray-500">
                {issue.scheduledFor
                  ? `Gönderim: ${formatDate(issue.scheduledFor)}`
                  : "Önce yukarıdan gönderim zamanını kaydedin."}
              </p>
            </form>
            <form action={scheduleSend.bind(null, issue.id)} className="space-y-2">
              <input type="hidden" name="mode" value="simdi" />
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="confirm" required />
                Tüm aktif abonelere şimdi gönderilsin ({activeSubscribers} kişi)
              </label>
              <SubmitButton variant="danger">Şimdi gönder</SubmitButton>
            </form>
            <form action={sendTest.bind(null, issue.id)} className="space-y-2">
              <SubmitButton variant="secondary">Test e-postası gönder</SubmitButton>
              <p className="text-xs text-gray-500">Yalnızca {admin.email} adresine.</p>
            </form>
          </div>
        )}
        {issue.status === "scheduled" && (
          <div className="flex flex-wrap items-center gap-4">
            <p className="text-sm">
              {formatDate(issue.scheduledFor)} tarihinde {activeSubscribers} aktif aboneye
              gönderilecek. Bu süre içinde haberleri düzenleyebilirsiniz.
            </p>
            <form action={cancelSchedule.bind(null, issue.id)}>
              <SubmitButton variant="secondary">Zamanlamayı iptal et</SubmitButton>
            </form>
            <form action={sendTest.bind(null, issue.id)}>
              <SubmitButton variant="secondary">Test e-postası gönder</SubmitButton>
            </form>
          </div>
        )}
        {(issue.status === "sending" || issue.status === "sent") && (
          <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-5">
            {[
              ["Alıcı", stats.recipients],
              ["Gönderildi", stats.sent],
              ["Bekliyor", stats.pending],
              ["Başarısız", stats.failed],
              ["Teslim edildi", stats.delivered],
              ["Açıldı", stats.opened],
              ["Tıklandı", stats.clicked],
              ["Geri döndü", stats.bounced],
              ["Şikâyet", stats.complained],
            ].map(([label, value]) => (
              <div key={label} className="rounded-md bg-gray-50 p-3">
                <dt className="text-xs text-gray-500">{label}</dt>
                <dd className="text-lg font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
        )}
        {issue.status === "sending" && (
          <p className="text-xs text-gray-500">
            Gönderim sürüyor; sayfayı yenileyerek ilerlemeyi görebilirsiniz.
          </p>
        )}
        {issue.status === "sent" && (
          <p className="text-xs text-gray-500">
            Açılma ve tıklama sayıları Resend webhook&apos;u ayarlıysa gelir. Apple Mail gibi
            istemciler açılmaları olduğundan fazla gösterebilir.
          </p>
        )}
      </section>

      <div className="grid gap-8 lg:grid-cols-[1fr_1fr]">
        <section className="space-y-4 rounded-lg bg-white p-6 ring-1 ring-gray-200">
          <h2 className="font-semibold">Bülten bilgileri</h2>
          {kaydedildi && (
            <p className="rounded-md bg-green-50 p-3 text-sm text-green-900">Bülten kaydedildi.</p>
          )}
          {taslak && !hasIntro && (
            <p className="rounded-md bg-blue-50 p-3 text-sm text-blue-900">
              Claude giriş yazısı taslağını hazırlıyor. Birkaç saniye sonra sayfayı yenileyin.
            </p>
          )}
          <IssueDetailsForm
            // Taslak geldiğinde formun yeni varsayılanlarla yeniden çizilmesi için.
            key={issue.updatedAt.toISOString()}
            action={saveIssue.bind(null, issue.id)}
            defaults={{
              title: issue.title,
              intro: issue.intro ?? "",
              scheduledFor: toLocalInput(issue.scheduledFor),
            }}
            readOnly={readOnly}
          />
          {!readOnly && !hasIntro && (
            <form className="border-t border-gray-100 pt-4">
              <SubmitButton variant="secondary" formAction={draftIntro.bind(null, issue.id)}>
                Giriş yazısını Claude yazsın
              </SubmitButton>
              <p className="mt-2 text-xs text-gray-500">
                Seçili haberlerden kısa bir giriş taslağı üretir (Sonnet 5.5). Taslağı kaydetmeden
                önce düzenleyebilirsiniz.
              </p>
            </form>
          )}
        </section>

        <section className="space-y-4 rounded-lg bg-white p-6 ring-1 ring-gray-200">
          <h2 className="font-semibold">Bültendeki haberler ({issue.items.length})</h2>
          {issue.items.length === 0 && (
            <p className="text-sm text-gray-600">Aşağıdaki onaylı haberlerden ekleyin.</p>
          )}
          <ol className="space-y-2">
            {issue.items.map((item, index) => {
              const summary = item.story.summaries[0];
              return (
                <li
                  key={item.storyId}
                  className="flex items-start gap-3 rounded-md border border-gray-100 p-3"
                >
                  <span className="w-6 text-sm text-gray-500">{index + 1}.</span>
                  <div className="flex-1 text-sm">
                    <Link
                      href={`/admin/hikaye/${item.storyId}`}
                      className="font-medium hover:underline"
                    >
                      {summary?.title ?? "(özetsiz hikâye)"}
                    </Link>
                    {summary && (
                      <p className="mt-1 line-clamp-2 text-gray-600">{summary.whatHappened}</p>
                    )}
                  </div>
                  {!readOnly && (
                    <form className="flex shrink-0 gap-1">
                      <SubmitButton
                        variant="secondary"
                        formAction={moveInIssue.bind(null, issue.id, item.storyId, "up")}
                      >
                        ↑
                      </SubmitButton>
                      <SubmitButton
                        variant="secondary"
                        formAction={moveInIssue.bind(null, issue.id, item.storyId, "down")}
                      >
                        ↓
                      </SubmitButton>
                      <SubmitButton
                        variant="danger"
                        formAction={removeFromIssue.bind(null, issue.id, item.storyId)}
                      >
                        Çıkar
                      </SubmitButton>
                    </form>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      </div>

      {!readOnly && (
        <section className="rounded-lg bg-white p-6 ring-1 ring-gray-200">
          <h2 className="font-semibold">Eklenebilecek onaylı haberler ({candidates.length})</h2>
          {candidates.length === 0 ? (
            <p className="mt-2 text-sm text-gray-600">
              Bültene girmemiş onaylı haber yok. Gelen kutusundan haber onaylayın.
            </p>
          ) : (
            <form action={addToIssue.bind(null, issue.id)} className="mt-4 space-y-3">
              <ul className="divide-y divide-gray-100">
                {candidates.map((story) => (
                  <li key={story.id} className="py-2">
                    <label className="flex items-start gap-3 text-sm">
                      <input type="checkbox" name="storyId" value={story.id} className="mt-1" />
                      <span className="flex-1">
                        <span className="font-medium">
                          {story.summaries[0]?.title ?? "(özetsiz hikâye)"}
                        </span>
                        <span className="ml-2 text-gray-500">
                          puan {story.importanceScore.toFixed(0)} · {formatDate(story.publishedAt)}
                        </span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
              <SubmitButton>Seçilenleri bültene ekle</SubmitButton>
            </form>
          )}
        </section>
      )}

      <section className="rounded-lg bg-white p-6 ring-1 ring-gray-200">
        <h2 className="mb-4 font-semibold">Önizleme</h2>
        <article className="mx-auto max-w-2xl space-y-5 rounded-md border border-gray-100 p-6">
          <h3 className="text-2xl font-bold">{issue.title}</h3>
          {hasIntro && <p className="whitespace-pre-line text-gray-800">{issue.intro}</p>}
          {issue.items.map((item) => {
            const summary = item.story.summaries[0];
            if (!summary) return null;
            return (
              <div key={item.storyId} className="space-y-1 border-t border-gray-100 pt-4">
                <h4 className="font-semibold">{summary.title}</h4>
                <p className="text-sm text-gray-800">
                  <strong>Ne oldu?</strong> {summary.whatHappened}
                </p>
                <p className="text-sm text-gray-800">
                  <strong>Neden önemli?</strong> {summary.whyItMatters}
                </p>
              </div>
            );
          })}
        </article>
      </section>
    </div>
  );
}
