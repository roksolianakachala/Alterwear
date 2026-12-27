CREATE TYPE "public"."replacement_status" AS ENUM('pending', 'accepted', 'declined', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."return_state" AS ENUM('ok', 'damaged', 'lost');--> statement-breakpoint
CREATE TABLE "booking_returns" (
	"booking_id" bigint PRIMARY KEY NOT NULL,
	"late_days" integer NOT NULL,
	"late_fee" integer NOT NULL,
	"accepted_by" uuid NOT NULL,
	"returned_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "booking_returns_values" CHECK ("booking_returns"."late_days" >= 0 and "booking_returns"."late_fee" >= 0)
);
--> statement-breakpoint
ALTER TABLE "booking_returns" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "condition_reports" (
	"booking_id" bigint NOT NULL,
	"inventory_item_id" bigint NOT NULL,
	"state" "return_state" NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"charge" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "condition_reports_booking_id_inventory_item_id_pk" PRIMARY KEY("booking_id","inventory_item_id"),
	CONSTRAINT "condition_reports_charge" CHECK ("condition_reports"."charge" >= 0 and ("condition_reports"."state" <> 'ok' or "condition_reports"."charge" = 0))
);
--> statement-breakpoint
ALTER TABLE "condition_reports" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "replacement_requests" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "replacement_requests_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"booking_id" bigint NOT NULL,
	"old_item_id" bigint NOT NULL,
	"new_item_id" bigint NOT NULL,
	"reason" text NOT NULL,
	"status" "replacement_status" DEFAULT 'pending' NOT NULL,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"decided_at" timestamp with time zone,
	CONSTRAINT "replacement_requests_items" CHECK ("replacement_requests"."old_item_id" <> "replacement_requests"."new_item_id")
);
--> statement-breakpoint
ALTER TABLE "replacement_requests" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "booking_returns" ADD CONSTRAINT "booking_returns_booking_id_bookings_id_fk" FOREIGN KEY ("booking_id") REFERENCES "public"."bookings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "booking_returns" ADD CONSTRAINT "booking_returns_accepted_by_profiles_id_fk" FOREIGN KEY ("accepted_by") REFERENCES "public"."profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "condition_reports" ADD CONSTRAINT "condition_reports_booking_id_booking_returns_booking_id_fk" FOREIGN KEY ("booking_id") REFERENCES "public"."booking_returns"("booking_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "condition_reports" ADD CONSTRAINT "condition_reports_inventory_item_id_inventory_items_id_fk" FOREIGN KEY ("inventory_item_id") REFERENCES "public"."inventory_items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "replacement_requests" ADD CONSTRAINT "replacement_requests_booking_id_bookings_id_fk" FOREIGN KEY ("booking_id") REFERENCES "public"."bookings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "replacement_requests" ADD CONSTRAINT "replacement_requests_old_item_id_inventory_items_id_fk" FOREIGN KEY ("old_item_id") REFERENCES "public"."inventory_items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "replacement_requests" ADD CONSTRAINT "replacement_requests_new_item_id_inventory_items_id_fk" FOREIGN KEY ("new_item_id") REFERENCES "public"."inventory_items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "replacement_requests" ADD CONSTRAINT "replacement_requests_created_by_profiles_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "replacement_requests_booking" ON "replacement_requests" USING btree ("booking_id");--> statement-breakpoint
CREATE UNIQUE INDEX "replacement_requests_one_pending" ON "replacement_requests" USING btree ("booking_id","old_item_id") WHERE "replacement_requests"."status" = 'pending';