CREATE TABLE "model_releases" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_slug" varchar(40) NOT NULL,
	"model" text NOT NULL,
	"model_key" varchar(80) NOT NULL,
	"status" varchar(10) NOT NULL,
	"release_date" date,
	"expected" text,
	"source_url" text NOT NULL,
	"story_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "model_releases" ADD CONSTRAINT "model_releases_story_id_stories_id_fk" FOREIGN KEY ("story_id") REFERENCES "public"."stories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "model_releases_company_model_idx" ON "model_releases" USING btree ("company_slug","model_key");--> statement-breakpoint
CREATE INDEX "model_releases_date_idx" ON "model_releases" USING btree ("release_date");