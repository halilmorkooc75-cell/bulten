CREATE TABLE "official_posts" (
	"url" text PRIMARY KEY NOT NULL,
	"listing" varchar(40) NOT NULL,
	"company_slug" varchar(40) NOT NULL,
	"title" text NOT NULL,
	"summary" text,
	"published_on" date NOT NULL,
	"models" text[],
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "official_posts_listing_idx" ON "official_posts" USING btree ("listing");