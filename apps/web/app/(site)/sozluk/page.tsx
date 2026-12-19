import type { Metadata } from "next";
import { brand } from "@bulten/email-templates";
import { GlossaryList } from "@/components/site/glossary-list";
import { GLOSSARY } from "@/lib/site/glossary";

export const metadata: Metadata = {
  title: "Yapay zekâ sözlüğü",
  description: `LLM, token, GPU ve diğer yapay zekâ terimlerinin sade Türkçe açıklamaları. ${brand.name} haberlerini okurken takıldığınız kelimeler.`,
  alternates: { canonical: "/sozluk" },
};

export default function GlossaryPage() {
  return (
    <section translate="no" className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">
          <span className="copy-tr">Yapay zekâ sözlüğü</span>
          <span className="copy-en">AI glossary</span>
        </h1>
        <p className="text-gray-700">
          <span className="copy-tr">
            Haberlerde sık geçen {GLOSSARY.length} terimin sade Türkçe açıklaması. Haber
            metinlerinde altı noktalı çizili kelimelerin üstüne gelerek (telefonda dokunarak) kısa
            açıklamayı da görebilirsiniz.
          </span>
          <span className="copy-en">
            Plain-English explanations of {GLOSSARY.length} terms that come up often in the news. In
            stories, hover over (or tap) a word with a dotted underline to see a short explanation.
          </span>
        </p>
      </header>
      <GlossaryList />
    </section>
  );
}
