CREATE TYPE "public"."delivery_status" AS ENUM('pending', 'sent', 'failed');--> statement-breakpoint
CREATE TABLE "issue_deliveries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"issue_id" uuid NOT NULL,
	"subscriber_id" uuid NOT NULL,
	"status" "delivery_status" DEFAULT 'pending' NOT NULL,
	"provider_message_id" text,
	"error" text,
	"sent_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "email_events" ADD COLUMN "webhook_id" text;--> statement-breakpoint
ALTER TABLE "issue_deliveries" ADD CONSTRAINT "issue_deliveries_issue_id_issues_id_fk" FOREIGN KEY ("issue_id") REFERENCES "public"."issues"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issue_deliveries" ADD CONSTRAINT "issue_deliveries_subscriber_id_subscribers_id_fk" FOREIGN KEY ("subscriber_id") REFERENCES "public"."subscribers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "issue_deliveries_issue_subscriber_key" ON "issue_deliveries" USING btree ("issue_id","subscriber_id");--> statement-breakpoint
CREATE INDEX "issue_deliveries_issue_status_idx" ON "issue_deliveries" USING btree ("issue_id","status");--> statement-breakpoint
CREATE INDEX "issue_deliveries_provider_message_idx" ON "issue_deliveries" USING btree ("provider_message_id");--> statement-breakpoint
CREATE UNIQUE INDEX "email_events_webhook_id_key" ON "email_events" USING btree ("webhook_id");