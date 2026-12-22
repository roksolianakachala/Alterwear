CREATE TABLE "compatibility_rules" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "compatibility_rules_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"first_type_id" bigint NOT NULL,
	"first_color" text NOT NULL,
	"second_type_id" bigint NOT NULL,
	"second_color" text NOT NULL,
	"reason" text NOT NULL,
	CONSTRAINT "compatibility_rules_pair" UNIQUE("first_type_id","first_color","second_type_id","second_color"),
	CONSTRAINT "compatibility_rules_types" CHECK ("compatibility_rules"."first_type_id" <> "compatibility_rules"."second_type_id")
);
--> statement-breakpoint
ALTER TABLE "compatibility_rules" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "size_charts" (
	"size" text PRIMARY KEY NOT NULL,
	"chest_min" integer NOT NULL,
	"chest_max" integer NOT NULL,
	"waist_min" integer NOT NULL,
	"waist_max" integer NOT NULL,
	"hips_min" integer NOT NULL,
	"hips_max" integer NOT NULL,
	"height_min" integer NOT NULL,
	"height_max" integer NOT NULL,
	CONSTRAINT "size_charts_ranges" CHECK ("size_charts"."chest_min" < "size_charts"."chest_max" and "size_charts"."waist_min" < "size_charts"."waist_max" and "size_charts"."hips_min" < "size_charts"."hips_max" and "size_charts"."height_min" < "size_charts"."height_max")
);
--> statement-breakpoint
ALTER TABLE "size_charts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "bookings" ALTER COLUMN "size" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "compatibility_rules" ADD CONSTRAINT "compatibility_rules_first_type_id_component_types_id_fk" FOREIGN KEY ("first_type_id") REFERENCES "public"."component_types"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "compatibility_rules" ADD CONSTRAINT "compatibility_rules_second_type_id_component_types_id_fk" FOREIGN KEY ("second_type_id") REFERENCES "public"."component_types"("id") ON DELETE no action ON UPDATE no action;