ALTER TABLE "creators" ADD COLUMN "currency" char(3) DEFAULT 'AUD' NOT NULL;--> statement-breakpoint
-- Polished fictional @alexsample example copy (safe for production migrate).
UPDATE "creators"
SET
  "display_name" = 'Alex Sample',
  "bio" = 'Sydney-based lifestyle creator covering coastal living, weekend food finds, and small-brand storytelling. I work with agencies and in-house teams on short-form video, Stories, and light event hosting — always with clear briefs and measurable deliverables.',
  "niche" = 'Lifestyle · food · coastal living',
  "book_me_for" = ARRAY['Instagram Reels','Stories','Event hosting','Brand ambassadorships']::text[],
  "location_label" = 'Sydney, Australia',
  "currency" = 'AUD',
  "visibility" = 'live',
  "briefs_enabled" = true,
  "consent_status" = 'granted',
  "updated_at" = now()
WHERE "handle" = 'alexsample';--> statement-breakpoint
UPDATE "packages" AS p
SET
  "title" = '1 Reel + 3 Stories',
  "description" = 'One 15–30s Reel plus three sequential Stories (product unbox or location shoot). Includes one revision round and usage rights for organic social for 90 days.',
  "display_mode" = 'starting_from',
  "starting_from_label" = 'AUD 1,500',
  "sort_order" = 0,
  "is_active" = true,
  "updated_at" = now()
FROM "creators" c
WHERE p."creator_id" = c."id"
  AND c."handle" = 'alexsample'
  AND (p."sort_order" = 0 OR p."title" = '1 Reel + 3 Stories');--> statement-breakpoint
UPDATE "packages" AS p
SET
  "title" = 'Half-day event appearance',
  "description" = 'Up to four hours on-site: welcome remarks or MC segment, photo moments with guests, and two Stories posted the same day. Travel within Greater Sydney included.',
  "display_mode" = 'starting_from',
  "starting_from_label" = 'AUD 2,800',
  "sort_order" = 1,
  "is_active" = true,
  "updated_at" = now()
FROM "creators" c
WHERE p."creator_id" = c."id"
  AND c."handle" = 'alexsample'
  AND (p."sort_order" = 1 OR p."title" IN ('Event hosting', 'Half-day event appearance'));--> statement-breakpoint
UPDATE "packages" AS p
SET
  "title" = '3-month brand retainer',
  "description" = 'Two Reels and four Stories per month for three months, plus a monthly planning call. Ideal for product launches and ongoing lifestyle partnerships.',
  "display_mode" = 'starting_from',
  "starting_from_label" = 'AUD 4,500 / month',
  "sort_order" = 2,
  "is_active" = true,
  "updated_at" = now()
FROM "creators" c
WHERE p."creator_id" = c."id"
  AND c."handle" = 'alexsample'
  AND (p."sort_order" = 2 OR p."title" IN ('3-month ambassador', '3-month brand retainer'));--> statement-breakpoint
UPDATE "past_brands" AS b
SET
  "name" = 'Harbour Swim Co',
  "link_url" = 'https://harbourswim.example',
  "sort_order" = 0
FROM "creators" c
WHERE b."creator_id" = c."id"
  AND c."handle" = 'alexsample'
  AND (b."sort_order" = 0 OR b."name" = 'Harbour Swim Co');--> statement-breakpoint
UPDATE "past_brands" AS b
SET
  "name" = 'Example Tea Co',
  "link_url" = 'https://tea.example',
  "sort_order" = 1
FROM "creators" c
WHERE b."creator_id" = c."id"
  AND c."handle" = 'alexsample'
  AND (b."sort_order" = 1 OR b."name" = 'Example Tea Co');--> statement-breakpoint
INSERT INTO "past_brands" ("creator_id", "name", "link_url", "sort_order")
SELECT c."id", 'North Shore Studio', 'https://northshore.example', 2
FROM "creators" c
WHERE c."handle" = 'alexsample'
  AND NOT EXISTS (
    SELECT 1 FROM "past_brands" b
    WHERE b."creator_id" = c."id" AND (b."name" = 'North Shore Studio' OR b."sort_order" = 2)
  );--> statement-breakpoint
UPDATE "creator_stats" AS s
SET
  "follower_count" = 12500,
  "is_visible" = true,
  "source_note" = 'fictional example — not a real account',
  "profile_url" = 'https://instagram.example/alexsample',
  "stat_updated_at" = now(),
  "updated_at" = now()
FROM "creators" c
WHERE s."creator_id" = c."id"
  AND c."handle" = 'alexsample'
  AND s."platform" = 'instagram';--> statement-breakpoint
UPDATE "creator_stats" AS s
SET
  "follower_count" = 8200,
  "is_visible" = true,
  "source_note" = 'fictional example — not a real account',
  "stat_updated_at" = now(),
  "updated_at" = now()
FROM "creators" c
WHERE s."creator_id" = c."id"
  AND c."handle" = 'alexsample'
  AND s."platform" = 'tiktok';
