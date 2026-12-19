CREATE TABLE "podcast_episodes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"episode_date" text NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"script" text NOT NULL,
	"story_ids" uuid[] DEFAULT '{}' NOT NULL,
	"voice" text NOT NULL,
	"mime_type" text DEFAULT 'audio/mpeg' NOT NULL,
	"audio" "bytea" NOT NULL,
	"bytes" integer NOT NULL,
	"duration_seconds" integer NOT NULL,
	"published_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "podcast_episodes_episode_date_unique" UNIQUE("episode_date")
);
