-- Одна річ не може мати двох чинних записів із періодами, що перетинаються.
-- Це перевіряє сама база, тому правило діє й для одночасних запитів.
-- Після скасування броні заповнюється released_at, і дати звільняються.
ALTER TABLE "inventory_allocations"
  ADD CONSTRAINT "prevent_double_booking"
  EXCLUDE USING gist ("inventory_item_id" WITH =, "occupied_period" WITH &&)
  WHERE ("released_at" IS NULL);
