import { StoryCardForm } from "@/components/admin/story-card-form";
import { listCategories } from "@/lib/admin/stories";
import { getDb } from "@/lib/db";
import { addManualStory } from "../../actions";

export const metadata = { title: "Haber ekle" };

export default async function NewStoryPage() {
  const categories = await listCategories(getDb());
  return (
    <section className="max-w-2xl rounded-lg bg-white p-6 ring-1 ring-gray-200">
      <h1 className="text-xl font-semibold">Haber ekle</h1>
      <p className="mt-1 mb-6 text-sm text-gray-600">
        Kaynaklarda olmayan bir haberi elle ekleyin. Eklenen haber doğrudan onaylı olur.
      </p>
      <StoryCardForm
        action={addManualStory}
        categories={categories}
        withUrl
        submitLabel="Haberi ekle"
      />
    </section>
  );
}
