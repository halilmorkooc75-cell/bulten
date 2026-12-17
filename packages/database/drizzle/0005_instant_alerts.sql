ALTER TYPE "public"."send_frequency" ADD VALUE 'instant';--> statement-breakpoint
CREATE TABLE "instant_deliveries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"subscriber_id" uuid NOT NULL,
	"story_id" uuid NOT NULL,
	"status" "delivery_status" DEFAULT 'sent' NOT NULL,
	"provider_message_id" text,
	"error" text,
	"sent_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "subscribers" ADD COLUMN "keywords" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "subscribers" ADD COLUMN "categories" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "instant_deliveries" ADD CONSTRAINT "instant_deliveries_subscriber_id_subscribers_id_fk" FOREIGN KEY ("subscriber_id") REFERENCES "public"."subscribers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "instant_deliveries" ADD CONSTRAINT "instant_deliveries_story_id_stories_id_fk" FOREIGN KEY ("story_id") REFERENCES "public"."stories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "instant_deliveries_subscriber_story_key" ON "instant_deliveries" USING btree ("subscriber_id","story_id");--> statement-breakpoint
CREATE INDEX "instant_deliveries_story_idx" ON "instant_deliveries" USING btree ("story_id");--> statement-breakpoint
CREATE INDEX "instant_deliveries_provider_message_idx" ON "instant_deliveries" USING btree ("provider_message_id");