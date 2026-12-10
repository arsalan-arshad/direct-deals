-- Schema-only: page currency for brief budget bands (ADR-045 / outage fix).
-- Idempotent so a re-run cannot fail if the column already exists.
ALTER TABLE "creators" ADD COLUMN IF NOT EXISTS "currency" char(3) DEFAULT 'AUD' NOT NULL;
