CREATE TYPE "public"."component_slot" AS ENUM('body', 'top', 'bottom', 'vest', 'shoulders', 'head', 'face', 'hand', 'belt');--> statement-breakpoint
ALTER TABLE "inventory_items" DROP CONSTRAINT "inventory_items_price";--> statement-breakpoint
ALTER TABLE "bookings" ALTER COLUMN "costume_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "saved_looks" ALTER COLUMN "costume_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "saved_looks" ALTER COLUMN "size" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "look_name" text;--> statement-breakpoint
ALTER TABLE "component_types" ADD COLUMN "slot" "component_slot";--> statement-breakpoint
ALTER TABLE "inventory_allocations" ADD COLUMN "daily_price" integer;--> statement-breakpoint
ALTER TABLE "inventory_allocations" ADD COLUMN "deposit" integer;--> statement-breakpoint
ALTER TABLE "inventory_items" ADD COLUMN "deposit" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_subject" CHECK (("bookings"."costume_id" is null) <> ("bookings"."look_name" is null));--> statement-breakpoint
ALTER TABLE "inventory_items" ADD CONSTRAINT "inventory_items_price" CHECK ("inventory_items"."daily_price" >= 0 and "inventory_items"."deposit" >= 0);--> statement-breakpoint
ALTER TABLE "saved_looks" ADD CONSTRAINT "saved_looks_subject" CHECK (("saved_looks"."costume_id" is null) = ("saved_looks"."size" is null));--> statement-breakpoint
-- Місце кожної наявної речі на людині: за ним конструктор знає, що можна вдягнути разом.
UPDATE "component_types" ct SET "slot" = known."slot"::"component_slot"
FROM (VALUES
  ('body', ARRAY[
    'gown-royal', 'knight-tunic', 'elf-dress', 'wizard-robe', 'flapper-dress', 'tuxedo', 'witch-dress', 'spacesuit',
    'fox-suit', 'fox-dress', 'wolf-suit', 'wolf-dress', 'hare-suit', 'hare-dress', 'bear-suit', 'bear-dress', 'cat-suit',
    'cat-dress', 'lion-suit', 'lion-dress', 'star-dress', 'angel-robe', 'santa-suit', 'helper-suit', 'fir-dress',
    'mary-robe', 'joseph-robe', 'magus-robe', 'shepherd-suit', 'bunny-suit', 'chick-suit', 'egg-suit', 'malvina-dress',
    'buratino-suit', 'village-dress', 'ball-gown', 'puss-suit'
  ]),
  ('top', ARRAY[
    'pirate-coat', 'zhupan', 'bearer-shirt'
  ]),
  ('bottom', ARRAY[
    'sharovary', 'bearer-sharovary'
  ]),
  ('vest', ARRAY[
    'shepherd-vest', 'bunny-vest'
  ]),
  ('shoulders', ARRAY[
    'velvet-cloak', 'domino-robe', 'angel-wings', 'magus-cloak', 'red-cloak', 'puss-cloak'
  ]),
  ('head', ARRAY[
    'crown', 'tricorn', 'mail-hood', 'diadem', 'pointed-hat', 'headband', 'helmet', 'fox-hat', 'wolf-hat', 'hare-hat',
    'bear-hat', 'cat-hat', 'lion-hat', 'halo', 'santa-hat', 'helper-hat', 'fir-star', 'mary-veil', 'joseph-scarf',
    'magus-crown', 'shepherd-hat', 'lamb-hat', 'flower-wreath', 'malvina-wig', 'striped-cap', 'ball-set', 'plumed-hat'
  ]),
  ('face', ARRAY[
    'venetian-mask', 'santa-beard'
  ]),
  ('hand', ARRAY[
    'staff', 'walking-staff', 'gift-chest', 'shepherd-crook', 'carol-star', 'egg-basket', 'gold-key', 'pie-basket'
  ]),
  ('belt', ARRAY[
    'sabre'
  ])
) AS known("slot", "slugs")
WHERE regexp_replace(ct."slug", '^child-', '') = ANY (known."slugs");--> statement-breakpoint
-- Застава за окрему річ: приблизно стільки ж разів більша за ціну доби, як і в готових костюмів.
UPDATE "inventory_items" SET "deposit" = round("daily_price" * 3.5 / 1000) * 1000;
