CREATE TABLE "content"."content_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"status" text DEFAULT 'new' NOT NULL,
	"page" text NOT NULL,
	"course_id" text,
	"chapter_id" text,
	"language" text NOT NULL,
	"kind" text NOT NULL,
	"passage_text" text,
	"passage_before" text,
	"passage_after" text,
	"details" text,
	"email" text,
	"content_hash" text,
	"device" text NOT NULL,
	"user_id" uuid,
	"ip_hash" text,
	"count" integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "content"."content_report_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"report_id" uuid NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"from_status" text,
	"to_status" text NOT NULL,
	"by_user_id" uuid,
	"note" text
);
--> statement-breakpoint
ALTER TABLE "content"."content_reports" ADD CONSTRAINT "content_reports_user_id_accounts_uid_fk" FOREIGN KEY ("user_id") REFERENCES "users"."accounts"("uid") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content"."content_report_events" ADD CONSTRAINT "content_report_events_report_id_content_reports_id_fk" FOREIGN KEY ("report_id") REFERENCES "content"."content_reports"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content"."content_report_events" ADD CONSTRAINT "content_report_events_by_user_id_accounts_uid_fk" FOREIGN KEY ("by_user_id") REFERENCES "users"."accounts"("uid") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "content_reports_chapter_id_status_index" ON "content"."content_reports" USING btree ("chapter_id","status");--> statement-breakpoint
CREATE INDEX "content_reports_status_index" ON "content"."content_reports" USING btree ("status");--> statement-breakpoint
CREATE INDEX "content_report_events_report_id_index" ON "content"."content_report_events" USING btree ("report_id");