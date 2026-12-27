CREATE TYPE "public"."booking_status" AS ENUM('hold', 'pending', 'confirmed', 'issued', 'returned', 'cancelled', 'rejected', 'expired');--> statement-breakpoint
CREATE TYPE "public"."item_condition" AS ENUM('available', 'repair', 'retired');--> statement-breakpoint
CREATE TYPE "public"."media_kind" AS ENUM('photo', 'model');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('client', 'manager');--> statement-breakpoint
CREATE TABLE "bookings" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "bookings_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"customer_id" uuid NOT NULL,
	"costume_id" bigint NOT NULL,
	"start_date" date NOT NULL,
	"end_date" date NOT NULL,
	"status" "booking_status" DEFAULT 'hold' NOT NULL,
	"total_price" integer NOT NULL,
	"deposit" integer NOT NULL,
	"hold_expires_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "bookings_dates" CHECK ("bookings"."end_date" >= "bookings"."start_date"),
	CONSTRAINT "bookings_money" CHECK ("bookings"."total_price" >= 0 and "bookings"."deposit" >= 0),
	CONSTRAINT "bookings_hold_expiry" CHECK ("bookings"."status" <> 'hold' or "bookings"."hold_expires_at" is not null)
);
--> statement-breakpoint
ALTER TABLE "bookings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "component_types" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "component_types_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"slug" text NOT NULL,
	"name" text NOT NULL,
	CONSTRAINT "component_types_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "component_types" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "costume_themes" (
	"costume_id" bigint NOT NULL,
	"theme_id" bigint NOT NULL,
	CONSTRAINT "costume_themes_costume_id_theme_id_pk" PRIMARY KEY("costume_id","theme_id")
);
--> statement-breakpoint
ALTER TABLE "costume_themes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "costumes" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "costumes_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"title" text NOT NULL,
	"description" text NOT NULL,
	"rental_terms" text NOT NULL,
	"daily_price" integer NOT NULL,
	"deposit" integer NOT NULL,
	"is_published" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "costumes_title_unique" UNIQUE("title"),
	CONSTRAINT "costumes_money" CHECK ("costumes"."daily_price" > 0 and "costumes"."deposit" >= 0)
);
--> statement-breakpoint
ALTER TABLE "costumes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "inventory_allocations" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "inventory_allocations_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"booking_id" bigint NOT NULL,
	"inventory_item_id" bigint NOT NULL,
	"occupied_period" "tstzrange" NOT NULL,
	"released_at" timestamp with time zone,
	CONSTRAINT "inventory_allocations_period" CHECK (not isempty("inventory_allocations"."occupied_period"))
);
--> statement-breakpoint
ALTER TABLE "inventory_allocations" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "inventory_items" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "inventory_items_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"code" text NOT NULL,
	"component_type_id" bigint NOT NULL,
	"name" text NOT NULL,
	"size" text NOT NULL,
	"color" text NOT NULL,
	"daily_price" integer NOT NULL,
	"condition" "item_condition" DEFAULT 'available' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "inventory_items_code_unique" UNIQUE("code"),
	CONSTRAINT "inventory_items_size" CHECK ("inventory_items"."size" in ('XS', 'S', 'M', 'L', 'XL', 'ONE')),
	CONSTRAINT "inventory_items_price" CHECK ("inventory_items"."daily_price" >= 0)
);
--> statement-breakpoint
ALTER TABLE "inventory_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "kit_requirements" (
	"costume_id" bigint NOT NULL,
	"component_type_id" bigint NOT NULL,
	"is_required" boolean DEFAULT true NOT NULL,
	CONSTRAINT "kit_requirements_costume_id_component_type_id_pk" PRIMARY KEY("costume_id","component_type_id")
);
--> statement-breakpoint
ALTER TABLE "kit_requirements" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "measurements" (
	"profile_id" uuid PRIMARY KEY NOT NULL,
	"height" integer NOT NULL,
	"chest" integer NOT NULL,
	"waist" integer NOT NULL,
	"hips" integer NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "measurements_positive" CHECK ("measurements"."height" > 0 and "measurements"."chest" > 0 and "measurements"."waist" > 0 and "measurements"."hips" > 0)
);
--> statement-breakpoint
ALTER TABLE "measurements" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "media_assets" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "media_assets_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"costume_id" bigint NOT NULL,
	"kind" "media_kind" DEFAULT 'photo' NOT NULL,
	"url" text NOT NULL,
	"alt" text NOT NULL,
	"position" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
ALTER TABLE "media_assets" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "profiles" (
	"id" uuid PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"full_name" text,
	"role" "user_role" DEFAULT 'client' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "profiles" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "themes" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "themes_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"description" text NOT NULL,
	CONSTRAINT "themes_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "themes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_customer_id_profiles_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_costume_id_costumes_id_fk" FOREIGN KEY ("costume_id") REFERENCES "public"."costumes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "costume_themes" ADD CONSTRAINT "costume_themes_costume_id_costumes_id_fk" FOREIGN KEY ("costume_id") REFERENCES "public"."costumes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "costume_themes" ADD CONSTRAINT "costume_themes_theme_id_themes_id_fk" FOREIGN KEY ("theme_id") REFERENCES "public"."themes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_allocations" ADD CONSTRAINT "inventory_allocations_booking_id_bookings_id_fk" FOREIGN KEY ("booking_id") REFERENCES "public"."bookings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_allocations" ADD CONSTRAINT "inventory_allocations_inventory_item_id_inventory_items_id_fk" FOREIGN KEY ("inventory_item_id") REFERENCES "public"."inventory_items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_items" ADD CONSTRAINT "inventory_items_component_type_id_component_types_id_fk" FOREIGN KEY ("component_type_id") REFERENCES "public"."component_types"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kit_requirements" ADD CONSTRAINT "kit_requirements_costume_id_costumes_id_fk" FOREIGN KEY ("costume_id") REFERENCES "public"."costumes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kit_requirements" ADD CONSTRAINT "kit_requirements_component_type_id_component_types_id_fk" FOREIGN KEY ("component_type_id") REFERENCES "public"."component_types"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "measurements" ADD CONSTRAINT "measurements_profile_id_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_costume_id_costumes_id_fk" FOREIGN KEY ("costume_id") REFERENCES "public"."costumes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "bookings_customer" ON "bookings" USING btree ("customer_id","created_at");--> statement-breakpoint
CREATE INDEX "costume_themes_theme" ON "costume_themes" USING btree ("theme_id");--> statement-breakpoint
CREATE INDEX "costumes_title_trgm" ON "costumes" USING gin ("title" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "costumes_daily_price" ON "costumes" USING btree ("daily_price");--> statement-breakpoint
CREATE INDEX "inventory_allocations_booking" ON "inventory_allocations" USING btree ("booking_id");--> statement-breakpoint
CREATE INDEX "inventory_items_type_size" ON "inventory_items" USING btree ("component_type_id","size");--> statement-breakpoint
CREATE INDEX "media_assets_costume" ON "media_assets" USING btree ("costume_id","position");