CREATE TYPE "public"."tailoring_status" AS ENUM('review', 'offered', 'accepted', 'sewing', 'fitting', 'ready', 'declined', 'cancelled');--> statement-breakpoint
ALTER TYPE "public"."exception_kind" ADD VALUE 'sewing';--> statement-breakpoint
ALTER TYPE "public"."item_condition" ADD VALUE 'sewing';--> statement-breakpoint
CREATE TABLE "tailoring_orders" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "tailoring_orders_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"customer_id" uuid NOT NULL,
	"status" "tailoring_status" DEFAULT 'review' NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"wishes" text DEFAULT '' NOT NULL,
	"theme_id" bigint,
	"parts" jsonb NOT NULL,
	"measurements" jsonb,
	"size" text NOT NULL,
	"photos" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"start_date" date NOT NULL,
	"end_date" date NOT NULL,
	"sewing_fee" integer NOT NULL,
	"rent" integer NOT NULL,
	"daily_price" integer NOT NULL,
	"deposit" integer NOT NULL,
	"note" text,
	"costume_id" bigint,
	"booking_id" bigint,
	"published_at" timestamp with time zone,
	"status_changed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tailoring_orders_costumeId_unique" UNIQUE("costume_id"),
	CONSTRAINT "tailoring_orders_bookingId_unique" UNIQUE("booking_id"),
	CONSTRAINT "tailoring_orders_dates" CHECK ("tailoring_orders"."end_date" >= "tailoring_orders"."start_date"),
	CONSTRAINT "tailoring_orders_money" CHECK ("tailoring_orders"."sewing_fee" >= 0 and "tailoring_orders"."rent" >= 0 and "tailoring_orders"."daily_price" > 0 and "tailoring_orders"."deposit" >= 0)
);
--> statement-breakpoint
ALTER TABLE "tailoring_orders" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "bookings" DROP CONSTRAINT "bookings_money";--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "sewing_fee" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "uploaded_images" ADD COLUMN "owner_id" uuid;--> statement-breakpoint
ALTER TABLE "tailoring_orders" ADD CONSTRAINT "tailoring_orders_customer_id_profiles_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tailoring_orders" ADD CONSTRAINT "tailoring_orders_theme_id_themes_id_fk" FOREIGN KEY ("theme_id") REFERENCES "public"."themes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tailoring_orders" ADD CONSTRAINT "tailoring_orders_costume_id_costumes_id_fk" FOREIGN KEY ("costume_id") REFERENCES "public"."costumes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tailoring_orders" ADD CONSTRAINT "tailoring_orders_booking_id_bookings_id_fk" FOREIGN KEY ("booking_id") REFERENCES "public"."bookings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "tailoring_orders_customer" ON "tailoring_orders" USING btree ("customer_id","created_at");--> statement-breakpoint
CREATE INDEX "tailoring_orders_status" ON "tailoring_orders" USING btree ("status");--> statement-breakpoint
ALTER TABLE "uploaded_images" ADD CONSTRAINT "uploaded_images_owner_id_profiles_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_money" CHECK ("bookings"."total_price" >= 0 and "bookings"."deposit" >= 0 and "bookings"."cancel_fee" >= 0 and "bookings"."sewing_fee" between 0 and "bookings"."total_price");