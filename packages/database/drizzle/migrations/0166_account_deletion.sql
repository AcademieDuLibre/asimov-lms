ALTER TABLE "users"."accounts" ADD COLUMN "deletion_requested_at" timestamp with time zone;--> statement-breakpoint
CREATE TABLE "users"."account_deletion_feedback" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"feedback" text NOT NULL
);
