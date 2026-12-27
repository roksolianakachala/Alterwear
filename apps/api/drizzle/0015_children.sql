CREATE TYPE "public"."audience" AS ENUM('adult', 'child');--> statement-breakpoint
ALTER TABLE "bookings" DROP CONSTRAINT "bookings_size";--> statement-breakpoint
ALTER TABLE "inventory_items" DROP CONSTRAINT "inventory_items_size";--> statement-breakpoint
ALTER TABLE "saved_looks" DROP CONSTRAINT "saved_looks_size";--> statement-breakpoint
ALTER TABLE "costumes" ADD COLUMN "audience" "audience" DEFAULT 'adult' NOT NULL;--> statement-breakpoint
ALTER TABLE "costumes" ADD COLUMN "adult_id" bigint;--> statement-breakpoint
ALTER TABLE "measurements" ADD COLUMN "audience" "audience" DEFAULT 'adult' NOT NULL;--> statement-breakpoint
ALTER TABLE "measurements" DROP CONSTRAINT "measurements_pkey";--> statement-breakpoint
ALTER TABLE "measurements" ADD CONSTRAINT "measurements_profile_id_audience_pk" PRIMARY KEY("profile_id","audience");--> statement-breakpoint
ALTER TABLE "tailoring_orders" ADD COLUMN "audience" "audience" DEFAULT 'adult' NOT NULL;--> statement-breakpoint
ALTER TABLE "costumes" ADD CONSTRAINT "costumes_adult_id_costumes_id_fk" FOREIGN KEY ("adult_id") REFERENCES "public"."costumes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "costumes" ADD CONSTRAINT "costumes_adultId_unique" UNIQUE("adult_id");--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_size" CHECK ("bookings"."size" in ('XS', 'S', 'M', 'L', 'XL', '56-62', '68-74', '80-86', '92-98', '104-110', '116-122', '128-134', '140-146', '152-158', '164-170'));--> statement-breakpoint
ALTER TABLE "inventory_items" ADD CONSTRAINT "inventory_items_size" CHECK ("inventory_items"."size" in ('XS', 'S', 'M', 'L', 'XL', '56-62', '68-74', '80-86', '92-98', '104-110', '116-122', '128-134', '140-146', '152-158', '164-170', 'ONE'));--> statement-breakpoint
ALTER TABLE "saved_looks" ADD CONSTRAINT "saved_looks_size" CHECK ("saved_looks"."size" in ('XS', 'S', 'M', 'L', 'XL', '56-62', '68-74', '80-86', '92-98', '104-110', '116-122', '128-134', '140-146', '152-158', '164-170'));--> statement-breakpoint
-- Дитяча сітка за зростом. Обхвати приблизні, як у звичайних таблицях дитячого одягу.
INSERT INTO "size_charts"
  ("size", "chest_min", "chest_max", "waist_min", "waist_max", "hips_min", "hips_max", "height_min", "height_max")
VALUES
  ('56-62', 38, 43, 38, 42, 38, 43, 50, 62),
  ('68-74', 43, 47, 42, 46, 43, 48, 62, 74),
  ('80-86', 47, 51, 46, 49, 48, 53, 74, 86),
  ('92-98', 51, 55, 49, 52, 53, 57, 86, 98),
  ('104-110', 55, 58, 52, 54, 57, 62, 98, 110),
  ('116-122', 58, 62, 54, 57, 62, 67, 110, 122),
  ('128-134', 62, 68, 57, 61, 67, 73, 122, 134),
  ('140-146', 68, 74, 61, 65, 73, 79, 134, 146),
  ('152-158', 74, 81, 65, 70, 79, 86, 146, 158),
  ('164-170', 81, 89, 70, 76, 86, 93, 158, 172);
