CREATE TABLE "company_financials" (
	"company_slug" varchar(64) NOT NULL,
	"period_end" date NOT NULL,
	"fiscal_year" integer NOT NULL,
	"currency" varchar(3) NOT NULL,
	"revenue" bigint,
	"operating_income" bigint,
	"net_income" bigint,
	"total_assets" bigint,
	"total_liabilities" bigint,
	"equity" bigint,
	"cash" bigint,
	"form" varchar(10),
	"filed_at" date,
	"source_url" text,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "company_financials_company_slug_period_end_pk" PRIMARY KEY("company_slug","period_end")
);
