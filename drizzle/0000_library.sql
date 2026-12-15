-- Reviewed baseline. bin/migrate.ts applies it as apologetics_owner; the host's
-- provision-app-database (or the test cluster in scripts/database.ts) creates schema app.
CREATE TABLE "app"."answers" (
	"revision" char(40) NOT NULL,
	"id" text NOT NULL,
	"essay" text NOT NULL,
	"section" text NOT NULL,
	"position" integer NOT NULL,
	"category" text NOT NULL,
	"passage" text NOT NULL,
	"question" text NOT NULL,
	"answer" text NOT NULL,
	"keywords" text[] NOT NULL,
	CONSTRAINT "answers_pkey" PRIMARY KEY("revision","id"),
	CONSTRAINT "answers_id_check" CHECK ("app"."answers"."id" ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
	CONSTRAINT "answers_position_check" CHECK ("app"."answers"."position" > 0)
);
--> statement-breakpoint
CREATE TABLE "app"."editions" (
	"revision" char(40) PRIMARY KEY NOT NULL,
	"digest" char(64) NOT NULL,
	"published_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "editions_revision_check" CHECK ("app"."editions"."revision" ~ '^[0-9a-f]{40}$'),
	CONSTRAINT "editions_digest_check" CHECK ("app"."editions"."digest" ~ '^[0-9a-f]{64}$')
);
--> statement-breakpoint
CREATE TABLE "app"."essays" (
	"revision" char(40) NOT NULL,
	"id" text NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"featured" boolean NOT NULL,
	"minutes" integer NOT NULL,
	"html" text NOT NULL,
	CONSTRAINT "essays_pkey" PRIMARY KEY("revision","id"),
	CONSTRAINT "essays_id_check" CHECK ("app"."essays"."id" ~ '^[a-z0-9]+(-[a-z0-9]+)*/[a-z0-9]+(-[a-z0-9]+)*$'),
	CONSTRAINT "essays_minutes_check" CHECK ("app"."essays"."minutes" > 0)
);
--> statement-breakpoint
CREATE TABLE "app"."sections" (
	"revision" char(40) NOT NULL,
	"essay" text NOT NULL,
	"position" integer NOT NULL,
	"anchor" text NOT NULL,
	"heading" text NOT NULL,
	CONSTRAINT "sections_pkey" PRIMARY KEY("revision","essay","position"),
	CONSTRAINT "sections_anchor_key" UNIQUE("revision","essay","anchor"),
	CONSTRAINT "sections_anchor_check" CHECK ("app"."sections"."anchor" ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
	CONSTRAINT "sections_position_check" CHECK ("app"."sections"."position" >= 0)
);
--> statement-breakpoint
ALTER TABLE "app"."answers" ADD CONSTRAINT "answers_section_fkey" FOREIGN KEY ("revision","essay","section") REFERENCES "app"."sections"("revision","essay","anchor") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."essays" ADD CONSTRAINT "essays_revision_fkey" FOREIGN KEY ("revision") REFERENCES "app"."editions"("revision") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."sections" ADD CONSTRAINT "sections_essay_fkey" FOREIGN KEY ("revision","essay") REFERENCES "app"."essays"("revision","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
-- Grants are not modeled by Drizzle. The site reads published editions and
-- nothing else; only the owner (through the migration role) writes them.
REVOKE ALL ON "app"."editions", "app"."essays", "app"."sections", "app"."answers" FROM apologetics_web;--> statement-breakpoint
GRANT SELECT ON "app"."editions", "app"."essays", "app"."sections", "app"."answers" TO apologetics_web;
