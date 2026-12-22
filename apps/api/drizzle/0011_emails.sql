ALTER TABLE "notifications" ADD COLUMN "emailed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "notifications" ADD COLUMN "email_attempts" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "notifications" ADD COLUMN "email_next_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "notifications" ADD COLUMN "email_error" text;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "wants_emails" boolean DEFAULT true NOT NULL;--> statement-breakpoint
CREATE INDEX "notifications_to_email" ON "notifications" USING btree ("created_at") WHERE "notifications"."emailed_at" is null;