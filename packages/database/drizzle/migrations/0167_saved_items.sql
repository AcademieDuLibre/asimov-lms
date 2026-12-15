CREATE TABLE "users"."saved_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"uid" uuid NOT NULL,
	"course_id" varchar(100),
	"tutorial_id" uuid,
	"resource_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "saved_items_uid_course_id_unique" UNIQUE("uid","course_id"),
	CONSTRAINT "saved_items_uid_tutorial_id_unique" UNIQUE("uid","tutorial_id"),
	CONSTRAINT "saved_items_uid_resource_id_unique" UNIQUE("uid","resource_id"),
	CONSTRAINT "saved_items_one_target" CHECK (num_nonnulls("users"."saved_items"."course_id", "users"."saved_items"."tutorial_id", "users"."saved_items"."resource_id") = 1)
);
--> statement-breakpoint
ALTER TABLE "users"."saved_items" ADD CONSTRAINT "saved_items_uid_accounts_uid_fk" FOREIGN KEY ("uid") REFERENCES "users"."accounts"("uid") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users"."saved_items" ADD CONSTRAINT "saved_items_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "content"."courses"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "users"."saved_items" ADD CONSTRAINT "saved_items_tutorial_id_tutorials_id_fk" FOREIGN KEY ("tutorial_id") REFERENCES "content"."tutorials"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users"."saved_items" ADD CONSTRAINT "saved_items_resource_id_resources_id_fk" FOREIGN KEY ("resource_id") REFERENCES "content"."resources"("id") ON DELETE cascade ON UPDATE cascade;
