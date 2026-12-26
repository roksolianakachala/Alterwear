-- Друга одиниця кожного спільного аксесуара: корони, плаща, маски. Вони одного розміру на всі костюми,
-- тому єдина корона не давала забронювати сукню іншого кольору на ті самі дати.
INSERT INTO "inventory_items" ("code", "component_type_id", "name", "size", "color", "daily_price")
SELECT i."code" || 'B', i."component_type_id", i."name", i."size", i."color", i."daily_price"
FROM "inventory_items" i
JOIN "component_types" ct ON ct."id" = i."component_type_id"
WHERE i."condition" <> 'retired'
  AND (i."size" = 'ONE' OR ct."slug" = 'child-velvet-cloak')
  AND i."code" ~ '^[A-Z]+-[0-9]{3}$'
  AND (
    SELECT count(*) FROM "inventory_items" same
    WHERE same."component_type_id" = i."component_type_id" AND same."color" = i."color" AND same."size" = i."size"
  ) = 1
ON CONFLICT ("code") DO NOTHING;
