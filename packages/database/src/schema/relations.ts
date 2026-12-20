import { relations } from "drizzle-orm";
import { adminSessions, adminUsers } from "./admin";
import { issueItems, issues } from "./issues";
import { memberSessions } from "./members";
import { storyReports } from "./reports";
import { rawItems, sources } from "./sources";
import { stories, storySummaries, storyTags, tags } from "./stories";
import { emailEvents, issueDeliveries, subscribers } from "./subscribers";
import { storyThreads } from "./threads";

export const sourcesRelations = relations(sources, ({ many }) => ({
  rawItems: many(rawItems),
}));

export const rawItemsRelations = relations(rawItems, ({ one }) => ({
  source: one(sources, { fields: [rawItems.sourceId], references: [sources.id] }),
  story: one(stories, { fields: [rawItems.storyId], references: [stories.id] }),
}));

export const storiesRelations = relations(stories, ({ many, one }) => ({
  thread: one(storyThreads, { fields: [stories.threadId], references: [storyThreads.id] }),
  rawItems: many(rawItems),
  summaries: many(storySummaries),
  storyTags: many(storyTags),
  issueItems: many(issueItems),
  reports: many(storyReports),
}));

export const storyThreadsRelations = relations(storyThreads, ({ many }) => ({
  stories: many(stories),
}));

export const storyReportsRelations = relations(storyReports, ({ one }) => ({
  story: one(stories, { fields: [storyReports.storyId], references: [stories.id] }),
}));

export const storySummariesRelations = relations(storySummaries, ({ one }) => ({
  story: one(stories, { fields: [storySummaries.storyId], references: [stories.id] }),
}));

export const tagsRelations = relations(tags, ({ many }) => ({
  storyTags: many(storyTags),
}));

export const storyTagsRelations = relations(storyTags, ({ one }) => ({
  story: one(stories, { fields: [storyTags.storyId], references: [stories.id] }),
  tag: one(tags, { fields: [storyTags.tagId], references: [tags.id] }),
}));

export const issuesRelations = relations(issues, ({ many }) => ({
  items: many(issueItems),
  emailEvents: many(emailEvents),
  deliveries: many(issueDeliveries),
}));

export const issueItemsRelations = relations(issueItems, ({ one }) => ({
  issue: one(issues, { fields: [issueItems.issueId], references: [issues.id] }),
  story: one(stories, { fields: [issueItems.storyId], references: [stories.id] }),
}));

export const subscribersRelations = relations(subscribers, ({ many }) => ({
  emailEvents: many(emailEvents),
  deliveries: many(issueDeliveries),
  sessions: many(memberSessions),
}));

export const memberSessionsRelations = relations(memberSessions, ({ one }) => ({
  subscriber: one(subscribers, {
    fields: [memberSessions.subscriberId],
    references: [subscribers.id],
  }),
}));

export const issueDeliveriesRelations = relations(issueDeliveries, ({ one }) => ({
  issue: one(issues, { fields: [issueDeliveries.issueId], references: [issues.id] }),
  subscriber: one(subscribers, {
    fields: [issueDeliveries.subscriberId],
    references: [subscribers.id],
  }),
}));

export const emailEventsRelations = relations(emailEvents, ({ one }) => ({
  subscriber: one(subscribers, {
    fields: [emailEvents.subscriberId],
    references: [subscribers.id],
  }),
  issue: one(issues, { fields: [emailEvents.issueId], references: [issues.id] }),
}));

export const adminUsersRelations = relations(adminUsers, ({ many }) => ({
  sessions: many(adminSessions),
}));

export const adminSessionsRelations = relations(adminSessions, ({ one }) => ({
  adminUser: one(adminUsers, { fields: [adminSessions.adminUserId], references: [adminUsers.id] }),
}));
