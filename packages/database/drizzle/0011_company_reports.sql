CREATE TABLE "company_reports" (
	"accession" varchar(25) PRIMARY KEY NOT NULL,
	"company_slug" varchar(64) NOT NULL,
	"form" varchar(10) NOT NULL,
	"period_end" date NOT NULL,
	"filed_at" date NOT NULL,
	"fiscal_year" integer NOT NULL,
	"fiscal_quarter" integer NOT NULL,
	"document_url" text NOT NULL,
	"statements" jsonb NOT NULL,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "company_reports_company_period_idx" ON "company_reports" USING btree ("company_slug","period_end");