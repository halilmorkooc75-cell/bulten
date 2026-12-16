import Link from "next/link";
import { SubmitButton } from "@/components/admin/submit-button";
import { formatDate, STORY_STATUS_LABELS } from "@/components/admin/labels";
import {
  inboxCounts,
  listCategories,
  listInbox,
  LOW_SCORE_THRESHOLD,
  type StoryStatus,
} from "@/lib/admin/stories";
import { getDb } from "@/lib/db";
import { changeStoryStatus, setOneStoryStatus } from "./actions";

export const metadata = { title: "Gelen kutusu" };

const TABS: StoryStatus[] = ["summarized", "new", "approved", "rejected"];

function href(params: Record<string, string | undefined>) {
  const search = new URLSearchParams(
    Object.entries(params).filter((e): e is [string, string] => Boolean(e[1])),
  );
  const query = search.toString();
  return query ? `/admin?${query}` : "/admin";
}

export default async function InboxPage({
  searchParams,
}: {
  searchParams: Promise<{ durum?: string; kategori?: string; tumu?: string }>;
}) {
  const params = await searchParams;
  const status = TABS.find((s) => s === params.durum) ?? "summarized";
  const includeLowScore = params.tumu === "1";
  const db = getDb();
  const [stories, counts, categories] = await Promise.all([
    listInbox(db, { status, category: params.kategori, includeLowScore }),
    inboxCounts(db),
    listCategories(db),
  ]);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        {TABS.map((tab) => (
          <Link
            key={tab}
            href={href({ durum: tab, kategori: params.kategori, tumu: params.tumu })}
            className={`rounded-full px-3 py-1 text-sm ${
              tab === status
                ? "bg-gray-900 text-white"
                : "bg-white text-gray-700 ring-1 ring-gray-200"
            }`}
          >
            {STORY_STATUS_LABELS[tab]} ({counts[tab]})
          </Link>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-gray-500">Kategori:</span>
        <Link
          href={href({ durum: status, tumu: params.tumu })}
          className={!params.kategori ? "font-semibold" : "text-gray-600"}
        >
          Tümü
        </Link>
        {categories.map((tag) => (
          <Link
            key={tag.slug}
            href={href({ durum: status, kategori: tag.slug, tumu: params.tumu })}
            className={params.kategori === tag.slug ? "font-semibold" : "text-gray-600"}
          >
            {tag.name}
          </Link>
        ))}
        <Link
          href={href({
            durum: status,
            kategori: params.kategori,
            tumu: includeLowScore ? undefined : "1",
          })}
          className="ml-auto text-gray-600 underline"
        >
          {includeLowScore
            ? `${LOW_SCORE_THRESHOLD} puan altını gizle`
            : `${LOW_SCORE_THRESHOLD} puan altını da göster`}
        </Link>
      </div>

      {stories.length === 0 ? (
        <p className="mt-12 text-center text-gray-500">Bu görünümde hikâye yok.</p>
      ) : (
        <form action={changeStoryStatus} className="mt-6">
          {(status === "summarized" || status === "new") && (
            <div className="mb-3 flex gap-2">
              <SubmitButton variant="success" name="status" value="approved">
                Seçilenleri onayla
              </SubmitButton>
              <SubmitButton variant="danger" name="status" value="rejected">
                Seçilenleri reddet
              </SubmitButton>
            </div>
          )}
          <ul className="divide-y divide-gray-200 rounded-lg bg-white ring-1 ring-gray-200">
            {stories.map((story) => {
              const summary = story.summaries[0];
              const sourceNames = [...new Set(story.rawItems.map((item) => item.source.name))];
              return (
                <li key={story.id} className="flex gap-4 p-4">
                  <input
                    type="checkbox"
                    name="storyId"
                    value={story.id}
                    aria-label="Seç"
                    className="mt-1"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-3">
                      <Link
                        href={`/admin/hikaye/${story.id}`}
                        className="font-medium hover:underline"
                      >
                        {summary?.title ?? story.rawItems[0]?.title ?? story.slug}
                      </Link>
                      <span className="shrink-0 text-xs text-gray-500">
                        puan {story.importanceScore.toFixed(0)}
                      </span>
                    </div>
                    {summary && (
                      <p className="mt-1 line-clamp-2 text-sm text-gray-700">
                        {summary.whatHappened}
                      </p>
                    )}
                    <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-gray-500">
                      <span>{sourceNames.join(", ")}</span>
                      <span>{formatDate(story.firstSeenAt)}</span>
                      {story.storyTags.map(({ tag }) => (
                        <span key={tag.slug} className="rounded bg-gray-100 px-1.5 py-0.5">
                          {tag.name}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-start gap-2">
                    {status !== "approved" && (
                      <SubmitButton
                        variant="success"
                        formAction={setOneStoryStatus.bind(null, story.id, "approved")}
                      >
                        Onayla
                      </SubmitButton>
                    )}
                    {status !== "rejected" && (
                      <SubmitButton
                        variant="danger"
                        formAction={setOneStoryStatus.bind(null, story.id, "rejected")}
                      >
                        Reddet
                      </SubmitButton>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </form>
      )}
    </div>
  );
}
