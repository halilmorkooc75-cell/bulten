import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { formatLongDate } from "@/components/site/format";
import { StoryCard } from "@/components/site/story-card";
import { SubscribeForm } from "@/components/site/subscribe-form";
import { getDb } from "@/lib/db";
import { getSentIssue } from "@/lib/site/stories";

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  await connection();
  const issue = await getSentIssue(getDb(), (await params).slug);
  return issue ? { title: issue.title, description: issue.intro?.slice(0, 160) ?? undefined } : {};
}

export default async function IssuePage({ params }: Params) {
  await connection();
  const issue = await getSentIssue(getDb(), (await params).slug);
  if (!issue) notFound();

  return (
    <article className="space-y-8">
      <header className="space-y-2">
        <p className="text-sm text-gray-500">
          Sayı {issue.number} · {formatLongDate(issue.sentAt)}
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-black">{issue.title}</h1>
      </header>
      {issue.intro && <p className="whitespace-pre-line text-lg text-gray-800">{issue.intro}</p>}
      <div className="divide-y divide-gray-100 border-t border-gray-100">
        {issue.items.map((item) => (
          <StoryCard key={item.storyId} story={item.story} showDate />
        ))}
      </div>
      <section className="rounded-xl bg-gray-50 p-6 ring-1 ring-gray-200">
        <h2 className="font-semibold">Sonraki sayı e-postanıza gelsin</h2>
        <div className="mt-3">
          <SubscribeForm source="bulten" />
        </div>
      </section>
      <Link href="/bultenler" className="inline-block text-sm text-gray-600 hover:underline">
        ← Bülten arşivi
      </Link>
    </article>
  );
}
