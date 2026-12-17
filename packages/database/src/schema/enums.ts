import { pgEnum } from "drizzle-orm/pg-core";

export const sourceType = pgEnum("source_type", [
  "rss",
  "github_trending",
  "hackernews",
  "arxiv",
  "manual",
]);

/** Bir hikâyenin toplama anından yayına kadarki yaşam döngüsü. */
export const storyStatus = pgEnum("story_status", [
  "new",
  "summarized",
  "approved",
  "rejected",
  "published",
]);

export const issueStatus = pgEnum("issue_status", ["draft", "scheduled", "sending", "sent"]);

export const subscriberStatus = pgEnum("subscriber_status", [
  "pending",
  "active",
  "unsubscribed",
  "bounced",
  "complained",
]);

/** weekly: haftalık bülten; instant: yeni haber yayınlanınca (filtreye uyanlar) anlık e-posta. */
export const sendFrequency = pgEnum("send_frequency", ["weekly", "daily", "instant"]);

export const emailEventType = pgEnum("email_event_type", [
  "sent",
  "delivered",
  "opened",
  "clicked",
  "bounced",
  "complained",
]);

export const adminRole = pgEnum("admin_role", ["editor"]);

/** Bir bültenin tek bir aboneye gönderim durumu. */
export const deliveryStatus = pgEnum("delivery_status", ["pending", "sent", "failed"]);
