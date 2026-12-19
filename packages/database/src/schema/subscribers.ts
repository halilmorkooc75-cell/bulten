import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  inet,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { createdAt, updatedAt } from "./columns";
import { deliveryStatus, emailEventType, sendFrequency, subscriberStatus } from "./enums";
import { issues } from "./issues";
import { stories } from "./stories";

/** Aboneler. E-posta uygulama tarafında küçük harfe çevrilerek saklanır. */
export const subscribers = pgTable(
  "subscribers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    status: subscriberStatus("status").notNull().default("pending"),
    lang: varchar("lang", { length: 5 }).notNull().default("tr"),
    frequency: sendFrequency("frequency").notNull().default("weekly"),
    /** Anlık abonelikte konu filtresi: anahtar kelimeler ("chatgpt", "claude"). */
    keywords: text("keywords")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    /** Anlık abonelikte kategori filtresi (etiket slug'ları). İkisi de boşsa her haber gider. */
    categories: text("categories")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    /**
     * Takip edilen şirketler (@bulten/config/companies slug'ları). Bu şirketlerin
     * haberleri, abonelik türünden bağımsız olarak anlık e-postayla gider.
     */
    companies: text("companies")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    /** Her sabah 08:00'de (TR) günün en önemli haberleri tek e-postada. */
    dailyDigest: boolean("daily_digest").notNull().default(false),
    /** Pazartesi sabahı haftalık AI raporu (haftanın özeti, hisseler, yeni modeller). */
    weeklyReport: boolean("weekly_report").notNull().default(false),
    /** Çift onay linkindeki token; onaydan sonra silinir. */
    confirmToken: text("confirm_token"),
    confirmTokenExpiresAt: timestamp("confirm_token_expires_at", { withTimezone: true }),
    /** Her e-postadaki tek tıkla çıkış linki için kalıcı token. */
    unsubscribeToken: text("unsubscribe_token").notNull(),
    /** KVKK/GDPR için açık rızanın kanıtı. */
    consentAt: timestamp("consent_at", { withTimezone: true }),
    consentIp: inet("consent_ip"),
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
    unsubscribedAt: timestamp("unsubscribed_at", { withTimezone: true }),
    signupSource: text("signup_source"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("subscribers_email_key").on(t.email),
    uniqueIndex("subscribers_confirm_token_key").on(t.confirmToken),
    uniqueIndex("subscribers_unsubscribe_token_key").on(t.unsubscribeToken),
    index("subscribers_status_frequency_idx").on(t.status, t.frequency),
    check("subscribers_email_lowercase", sql`${t.email} = lower(${t.email})`),
  ],
);

/** Gönderim ve etkileşim olayları (e-posta servisinin webhook'larından). */
export const emailEvents = pgTable(
  "email_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    subscriberId: uuid("subscriber_id").references(() => subscribers.id, { onDelete: "set null" }),
    issueId: uuid("issue_id").references(() => issues.id, { onDelete: "set null" }),
    type: emailEventType("type").notNull(),
    providerMessageId: text("provider_message_id"),
    /** Tıklama olaylarında tıklanan link. */
    url: text("url"),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull().defaultNow(),
    payload: jsonb("payload"),
    /** Webhook teslimatının kimliği (svix-id); aynı olay iki kez gelirse tek kayıt kalır. */
    webhookId: text("webhook_id"),
  },
  (t) => [
    uniqueIndex("email_events_webhook_id_key").on(t.webhookId),
    index("email_events_issue_type_idx").on(t.issueId, t.type),
    index("email_events_subscriber_idx").on(t.subscriberId),
    index("email_events_provider_message_idx").on(t.providerMessageId),
  ],
);

/**
 * Bir bültenin her aboneye gönderimi. Gönderim başlarken o anki aktif
 * aboneler buraya yazılır; worker yarıda kesilirse kaldığı yerden devam eder
 * ve kimseye iki kez gönderilmez.
 */
export const issueDeliveries = pgTable(
  "issue_deliveries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    issueId: uuid("issue_id")
      .notNull()
      .references(() => issues.id, { onDelete: "cascade" }),
    subscriberId: uuid("subscriber_id")
      .notNull()
      .references(() => subscribers.id, { onDelete: "cascade" }),
    status: deliveryStatus("status").notNull().default("pending"),
    providerMessageId: text("provider_message_id"),
    error: text("error"),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("issue_deliveries_issue_subscriber_key").on(t.issueId, t.subscriberId),
    index("issue_deliveries_issue_status_idx").on(t.issueId, t.status),
    index("issue_deliveries_provider_message_idx").on(t.providerMessageId),
  ],
);

/**
 * Anlık abonelikte bir haberin bir aboneye gönderimi. Aynı haber aynı
 * aboneye ikinci kez gönderilmez.
 */
export const instantDeliveries = pgTable(
  "instant_deliveries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    subscriberId: uuid("subscriber_id")
      .notNull()
      .references(() => subscribers.id, { onDelete: "cascade" }),
    storyId: uuid("story_id")
      .notNull()
      .references(() => stories.id, { onDelete: "cascade" }),
    status: deliveryStatus("status").notNull().default("sent"),
    providerMessageId: text("provider_message_id"),
    error: text("error"),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("instant_deliveries_subscriber_story_key").on(t.subscriberId, t.storyId),
    index("instant_deliveries_story_idx").on(t.storyId),
    index("instant_deliveries_provider_message_idx").on(t.providerMessageId),
  ],
);

/**
 * Otomatik özet e-postaları: günlük özet (kind "daily", dönem "2026-12-19")
 * ve haftalık AI raporu (kind "weekly", dönem o haftanın pazartesi tarihi).
 * İçerik dönem başında bir kez çizilip saklanır; herkese aynı e-posta gider.
 */
export const digests = pgTable(
  "digests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    kind: varchar("kind", { length: 16 }).notNull(),
    periodKey: varchar("period_key", { length: 16 }).notNull(),
    subject: text("subject").notNull(),
    html: text("html").notNull(),
    text: text("text").notNull(),
    storyIds: uuid("story_ids")
      .array()
      .notNull()
      .default(sql`'{}'::uuid[]`),
    createdAt: createdAt(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("digests_kind_period_key").on(t.kind, t.periodKey),
    check("digests_kind_check", sql`${t.kind} in ('daily', 'weekly')`),
  ],
);

/** Bir özet e-postasının bir aboneye gönderimi; aynı özet ikinci kez gitmez. */
export const digestDeliveries = pgTable(
  "digest_deliveries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    digestId: uuid("digest_id")
      .notNull()
      .references(() => digests.id, { onDelete: "cascade" }),
    subscriberId: uuid("subscriber_id")
      .notNull()
      .references(() => subscribers.id, { onDelete: "cascade" }),
    status: deliveryStatus("status").notNull().default("pending"),
    providerMessageId: text("provider_message_id"),
    error: text("error"),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("digest_deliveries_digest_subscriber_key").on(t.digestId, t.subscriberId),
    index("digest_deliveries_digest_status_idx").on(t.digestId, t.status),
    index("digest_deliveries_sent_at_idx").on(t.sentAt),
  ],
);
