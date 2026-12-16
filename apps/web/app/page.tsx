import { brand } from "@bulten/email-templates";

const categories = ["LLM", "Görsel/Video AI", "Açık Kaynak", "Araştırma", "Araçlar"];

export default function HomePage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-16">
      <h1 className="text-4xl font-semibold tracking-tight">{brand.name}</h1>
      <p className="mt-3 text-lg text-gray-600">{brand.tagline}</p>
      <ul className="mt-8 flex flex-wrap gap-2" aria-label="Kategoriler">
        {categories.map((name) => (
          <li key={name} className="rounded-full border border-gray-200 px-3 py-1 text-sm">
            {name}
          </li>
        ))}
      </ul>
      <p className="mt-12 text-sm text-gray-500">
        Haber akışı ve bülten arşivi yakında burada olacak.
      </p>
    </main>
  );
}
