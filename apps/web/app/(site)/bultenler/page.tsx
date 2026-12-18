import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { formatLongDate } from "@/components/site/format";
import { SubscribeSection } from "@/components/site/subscribe-form";
import { getDb } from "@/lib/db";
import { listSentIssues } from "@/lib/site/stories";

export const metadata: Metadata = {
  title: "Bülten arşivi",
  description: "Gönderilmiş tüm haftalık yapay zekâ bültenleri.",
};

export default async function ArchivePage() {
  await connection();
  const issues = await listSentIssues(getDb());
  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold text-black">Bülten arşivi</h1>
      {issues.length === 0 ? (
        <p className="text-gray-600">İlk sayı henüz gönderilmedi. Kaçırmamak için abone olun.</p>
      ) : (
        <ul className="divide-y divide-gray-100">
          {issues.map((issue) => (
            <li key={issue.id} className="py-4">
              <Link href={`/bultenler/${issue.slug}`} className="group block space-y-1">
                <span className="text-sm text-gray-500">
                  Sayı {issue.number} · {formatLongDate(issue.sentAt)}
                </span>
                <span className="block text-lg font-bold text-black group-hover:text-blue-700">
                  {issue.title}
                </span>
                {issue.intro && (
                  <span className="line-clamp-2 block text-gray-600">{issue.intro}</span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <SubscribeSection title="Her hafta e-postanıza gelsin" source="arsiv" />
    </div>
  );
}
