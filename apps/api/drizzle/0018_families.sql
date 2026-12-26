CREATE TABLE "family_bookings" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "family_bookings_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"customer_id" uuid NOT NULL,
	"title" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "family_bookings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "family_set_costumes" (
	"set_id" bigint NOT NULL,
	"costume_id" bigint NOT NULL,
	"position" integer NOT NULL,
	CONSTRAINT "family_set_costumes_set_id_costume_id_pk" PRIMARY KEY("set_id","costume_id")
);
--> statement-breakpoint
ALTER TABLE "family_set_costumes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "family_sets" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "family_sets_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	CONSTRAINT "family_sets_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "family_sets" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "family_id" bigint;--> statement-breakpoint
ALTER TABLE "family_bookings" ADD CONSTRAINT "family_bookings_customer_id_profiles_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "family_set_costumes" ADD CONSTRAINT "family_set_costumes_set_id_family_sets_id_fk" FOREIGN KEY ("set_id") REFERENCES "public"."family_sets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "family_set_costumes" ADD CONSTRAINT "family_set_costumes_costume_id_costumes_id_fk" FOREIGN KEY ("costume_id") REFERENCES "public"."costumes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_family_id_family_bookings_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."family_bookings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "bookings_family" ON "bookings" USING btree ("family_id");