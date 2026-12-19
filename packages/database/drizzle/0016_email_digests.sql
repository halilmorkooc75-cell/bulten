CREATE TABLE "digest_deliveries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"digest_id" uuid NOT NULL,
	"subscriber_id" uuid NOT NULL,
	"status" "delivery_status" DEFAULT 'pending' NOT NULL,
	"provider_message_id" text,
	"error" text,
	"sent_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "digests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" varchar(16) NOT NULL,
	"period_key" varchar(16) NOT NULL,
	"subject" text NOT NULL,
	"html" text NOT NULL,
	"text" text NOT NULL,
	"story_ids" uuid[] DEFAULT '{}'::uuid[] NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone,
	CONSTRAINT "digests_kind_check" CHECK ("digests"."kind" in ('daily', 'weekly'))
);
--> statement-breakpoint
ALTER TABLE "subscribers" ADD COLUMN "daily_digest" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "subscribers" ADD COLUMN "weekly_report" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "digest_deliveries" ADD CONSTRAINT "digest_deliveries_digest_id_digests_id_fk" FOREIGN KEY ("digest_id") REFERENCES "public"."digests"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "digest_deliveries" ADD CONSTRAINT "digest_deliveries_subscriber_id_subscribers_id_fk" FOREIGN KEY ("subscriber_id") REFERENCES "public"."subscribers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "digest_deliveries_digest_subscriber_key" ON "digest_deliveries" USING btree ("digest_id","subscriber_id");--> statement-breakpoint
CREATE INDEX "digest_deliveries_digest_status_idx" ON "digest_deliveries" USING btree ("digest_id","status");--> statement-breakpoint
CREATE INDEX "digest_deliveries_sent_at_idx" ON "digest_deliveries" USING btree ("sent_at");--> statement-breakpoint
CREATE UNIQUE INDEX "digests_kind_period_key" ON "digests" USING btree ("kind","period_key");--> statement-breakpoint
-- Haftalık seçen mevcut aboneler otomatik haftalık raporu alır (şimdiye dek hiç bülten gönderilmedi).
UPDATE "subscribers" SET "weekly_report" = true WHERE "frequency" = 'weekly';
