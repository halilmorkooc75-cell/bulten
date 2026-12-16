import type { StoryStatus } from "@/lib/admin/stories";
import type { IssueStatus } from "@/lib/admin/issues";

export const STORY_STATUS_LABELS: Record<StoryStatus, string> = {
  new: "Özet bekliyor",
  summarized: "Onay bekliyor",
  approved: "Onaylandı",
  rejected: "Reddedildi",
  published: "Bültende yayınlandı",
};

export const ISSUE_STATUS_LABELS: Record<IssueStatus, string> = {
  draft: "Taslak",
  scheduled: "Zamanlandı",
  sending: "Gönderiliyor",
  sent: "Gönderildi",
};

const dateFormat = new Intl.DateTimeFormat("tr-TR", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Istanbul",
});

export function formatDate(date: Date | null | undefined): string {
  return date ? dateFormat.format(date) : "-";
}
