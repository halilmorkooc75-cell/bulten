CREATE TABLE "story_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"story_id" uuid NOT NULL,
	"reason" varchar(20) NOT NULL,
	"note" text,
	"subscriber_id" uuid,
	"ip_hash" text,
	"status" varchar(10) DEFAULT 'open' NOT NULL,
	"resolved_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "story_reports" ADD CONSTRAINT "story_reports_story_id_stories_id_fk" FOREIGN KEY ("story_id") REFERENCES "public"."stories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "story_reports" ADD CONSTRAINT "story_reports_subscriber_id_subscribers_id_fk" FOREIGN KEY ("subscriber_id") REFERENCES "public"."subscribers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "story_reports_status_idx" ON "story_reports" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "story_reports_story_idx" ON "story_reports" USING btree ("story_id");--> statement-breakpoint
CREATE INDEX "story_reports_ip_idx" ON "story_reports" USING btree ("ip_hash","created_at");