import { notFound } from "next/navigation";
import { z } from "zod";
import { formatDate, STORY_STATUS_LABELS } from "@/components/admin/labels";
import { StoryCardForm } from "@/components/admin/story-card-form";
import { SubmitButton } from "@/components/admin/submit-button";
import { getStoryForEdit, listCategories } from "@/lib/admin/stories";
import { getDb } from "@/lib/db";
import { saveStory, setOneStoryStatus } from "../../actions";

export const metadata = { title: "Hikâye" };

export default async function StoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ eklendi?: string }>;
}) {
  const { id } = await params;
  const { eklendi } = await searchParams;
  if (!z.uuid().safeParse(id).success) notFound();

  const db = getDb();
  const [story, categories] = await Promise.all([getStoryForEdit(db, id), listCategories(db)]);
  if (!story) notFound();
  const summary = story.summaries[0];

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
      <section className="rounded-lg bg-white p-6 ring-1 ring-gray-200">
        {eklendi && (
          <p className="mb-4 rounded-md bg-green-50 p-3 text-sm text-green-900">
            Haber eklendi ve onaylandı.
          </p>
        )}
        <div className="mb-6 flex items-center gap-3 text-sm">
          <span className="rounded-full bg-gray-100 px-2.5 py-0.5">
            {STORY_STATUS_LABELS[story.status]}
          </span>
          <span className="text-gray-500">puan {story.importanceScore.toFixed(0)}</span>
          {summary?.editedByEditor && <span className="text-gray-500">editör düzenledi</span>}
          {summary?.model && !summary.editedByEditor && (
            <span className="text-gray-500">özet: {summary.model}</span>
          )}
        </div>
        {!summary && (
          <p className="mb-4 rounded-md bg-amber-50 p-3 text-sm text-amber-900">
            Bu hikâye henüz özetlenmedi. Kartı elle yazabilir ya da worker&apos;ın özetlemesini
            bekleyebilirsiniz.
          </p>
        )}
        <StoryCardForm
          action={saveStory.bind(null, story.id)}
          categories={categories}
          defaults={{
            title: summary?.title ?? story.rawItems[0]?.title,
            whatHappened: summary?.whatHappened,
            whyItMatters: summary?.whyItMatters,
            categories: story.storyTags.map(({ tag }) => tag.slug),
          }}
          submitLabel="Kartı kaydet"
        />
        <form className="mt-6 flex gap-2 border-t border-gray-100 pt-6">
          {story.status !== "approved" && (
            <SubmitButton
              variant="success"
              formAction={setOneStoryStatus.bind(null, story.id, "approved")}
            >
              Onayla
            </SubmitButton>
          )}
          {story.status !== "rejected" && (
            <SubmitButton
              variant="danger"
              formAction={setOneStoryStatus.bind(null, story.id, "rejected")}
            >
              Reddet
            </SubmitButton>
          )}
        </form>
      </section>

      <aside className="space-y-3">
        <h2 className="text-sm font-semibold text-gray-700">Kaynaklar ({story.rawItems.length})</h2>
        {story.rawItems.map((item) => (
          <div key={item.id} className="rounded-lg bg-white p-4 text-sm ring-1 ring-gray-200">
            <a
              href={item.url}
              target="_blank"
              rel="noreferrer"
              className="font-medium hover:underline"
            >
              {item.title}
            </a>
            <div className="mt-1 text-xs text-gray-500">
              {item.source.name} · {formatDate(item.publishedAt ?? item.fetchedAt)}
            </div>
            {item.content && <p className="mt-2 line-clamp-6 text-gray-700">{item.content}</p>}
          </div>
        ))}
      </aside>
    </div>
  );
}
