CREATE TYPE "public"."share_kind" AS ENUM('tree', 'person');--> statement-breakpoint
CREATE TABLE "share_links" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"token" text NOT NULL,
	"kind" "share_kind" NOT NULL,
	"person_id" uuid NOT NULL,
	"up" integer,
	"down" integer,
	"include_living" boolean DEFAULT false NOT NULL,
	"include_media" boolean DEFAULT false NOT NULL,
	"include_notes" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "share_links" ADD CONSTRAINT "share_links_person_id_persons_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."persons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "share_links_token_idx" ON "share_links" USING btree ("token");