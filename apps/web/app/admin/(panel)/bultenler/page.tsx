import Link from "next/link";
import { formatDate, ISSUE_STATUS_LABELS } from "@/components/admin/labels";
import { SubmitButton } from "@/components/admin/submit-button";
import { listIssues } from "@/lib/admin/issues";
import { getDb } from "@/lib/db";
import { newIssue } from "../actions";

export const metadata = { title: "Bültenler" };

export default async function IssuesPage() {
  const issues = await listIssues(getDb());
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Bültenler</h1>
        <form action={newIssue}>
          <SubmitButton>Yeni bülten</SubmitButton>
        </form>
      </div>
      {issues.length === 0 ? (
        <p className="rounded-lg bg-white p-6 text-sm text-gray-600 ring-1 ring-gray-200">
          Henüz bülten yok. &quot;Yeni bülten&quot; ile ilk taslağı açın, sonra onaylı haberleri
          ekleyin.
        </p>
      ) : (
        <ul className="divide-y divide-gray-100 rounded-lg bg-white ring-1 ring-gray-200">
          {issues.map((issue) => (
            <li key={issue.id}>
              <Link
                href={`/admin/bultenler/${issue.id}`}
                className="flex items-center gap-4 px-4 py-3 text-sm hover:bg-gray-50"
              >
                <span className="w-12 text-gray-500">#{issue.number}</span>
                <span className="flex-1 font-medium">{issue.title}</span>
                <span className="text-gray-500">{issue.items.length} haber</span>
                <span className="w-40 text-right text-gray-500">
                  {formatDate(issue.sentAt ?? issue.scheduledFor)}
                </span>
                <span className="w-28 rounded-full bg-gray-100 px-2.5 py-0.5 text-center">
                  {ISSUE_STATUS_LABELS[issue.status]}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
