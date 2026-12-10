-- Dedupe @alexsample past brands (0003 UPDATE OR-matching duplicated Harbour Swim Co)
-- + store Resend/provider failure codes on outbound_emails (never recipient addresses).
ALTER TABLE "outbound_emails" ADD COLUMN IF NOT EXISTS "provider_error_code" text;--> statement-breakpoint
DELETE FROM "past_brands" AS b
USING "creators" AS c
WHERE b."creator_id" = c."id"
  AND c."handle" = 'alexsample';--> statement-breakpoint
INSERT INTO "past_brands" ("creator_id", "name", "link_url", "sort_order")
SELECT c."id", v."name", v."link_url", v."sort_order"
FROM "creators" c
CROSS JOIN (
  VALUES
    ('Harbour Swim Co', 'https://harbourswim.example', 0),
    ('North Shore Studio', 'https://northshore.example', 1)
) AS v("name", "link_url", "sort_order")
WHERE c."handle" = 'alexsample';
