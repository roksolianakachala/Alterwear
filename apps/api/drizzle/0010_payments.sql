CREATE TYPE "public"."payment_kind" AS ENUM('rent', 'deposit');--> statement-breakpoint
CREATE TYPE "public"."payment_method" AS ENUM('cash', 'card');--> statement-breakpoint
CREATE TABLE "payments" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "payments_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"booking_id" bigint NOT NULL,
	"kind" "payment_kind" NOT NULL,
	"method" "payment_method" NOT NULL,
	"amount" integer NOT NULL,
	"recorded_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "payments_amount" CHECK ("payments"."amount" <> 0)
);
--> statement-breakpoint
ALTER TABLE "payments" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_booking_id_bookings_id_fk" FOREIGN KEY ("booking_id") REFERENCES "public"."bookings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_recorded_by_profiles_id_fk" FOREIGN KEY ("recorded_by") REFERENCES "public"."profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "payments_booking" ON "payments" USING btree ("booking_id");--> statement-breakpoint
CREATE INDEX "payments_created" ON "payments" USING btree ("created_at");--> statement-breakpoint
-- Костюми, видані до появи каси: гроші за них уже взяли.
INSERT INTO "payments" ("booking_id", "kind", "method", "amount", "recorded_by", "created_at")
SELECT b.id, p.kind::payment_kind, 'cash', p.amount, h.changed_by, h.changed_at
FROM bookings b
JOIN booking_status_history h ON h.booking_id = b.id AND h.status = 'issued'
CROSS JOIN LATERAL (VALUES ('rent', b.total_price), ('deposit', b.deposit)) AS p(kind, amount)
WHERE b.status IN ('issued', 'returned') AND p.amount > 0;
--> statement-breakpoint
INSERT INTO "payments" ("booking_id", "kind", "method", "amount", "recorded_by", "created_at")
SELECT * FROM (
	SELECT b.id, 'deposit'::payment_kind, 'cash'::payment_method,
		(COALESCE(r.late_fee, 0) + (SELECT COALESCE(SUM(c.charge), 0) FROM condition_reports c WHERE c.booking_id = b.id) - b.deposit)::integer AS amount,
		h.changed_by, h.changed_at
	FROM bookings b
	JOIN booking_status_history h ON h.booking_id = b.id AND h.status = 'returned'
	LEFT JOIN booking_returns r ON r.booking_id = b.id
	WHERE b.status = 'returned'
) refund WHERE refund.amount <> 0;
