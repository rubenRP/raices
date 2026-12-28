CREATE TABLE "dismissed_warnings" (
	"person_id" uuid NOT NULL,
	"check_name" text NOT NULL,
	"subject_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "dismissed_warnings_person_id_check_name_subject_id_pk" PRIMARY KEY("person_id","check_name","subject_id")
);
--> statement-breakpoint
ALTER TABLE "dismissed_warnings" ADD CONSTRAINT "dismissed_warnings_person_id_persons_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."persons"("id") ON DELETE cascade ON UPDATE no action;