CREATE TABLE "skipped_checks" (
	"person_id" uuid NOT NULL,
	"check_name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "skipped_checks_person_id_check_name_pk" PRIMARY KEY("person_id","check_name")
);
--> statement-breakpoint
ALTER TABLE "skipped_checks" ADD CONSTRAINT "skipped_checks_person_id_persons_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."persons"("id") ON DELETE cascade ON UPDATE no action;