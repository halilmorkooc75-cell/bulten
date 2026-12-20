CREATE TABLE "story_threads" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"story_count" integer DEFAULT 0 NOT NULL,
	"first_at" timestamp with time zone NOT NULL,
	"last_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "stories" ADD COLUMN "thread_id" uuid;--> statement-breakpoint
ALTER TABLE "stories" ADD COLUMN "thread_checked_at" timestamp with time zone;--> statement-breakpoint
CREATE UNIQUE INDEX "story_threads_slug_key" ON "story_threads" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "story_threads_last_at_idx" ON "story_threads" USING btree ("last_at");--> statement-breakpoint
ALTER TABLE "stories" ADD CONSTRAINT "stories_thread_id_story_threads_id_fk" FOREIGN KEY ("thread_id") REFERENCES "public"."story_threads"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "stories_thread_id_idx" ON "stories" USING btree ("thread_id");