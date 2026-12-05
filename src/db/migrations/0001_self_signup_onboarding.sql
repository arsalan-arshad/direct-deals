CREATE TYPE "public"."ownership_verification_method" AS ENUM('bio_code', 'profile_link');--> statement-breakpoint
ALTER TYPE "public"."page_visibility" ADD VALUE 'pending_review' BEFORE 'demo_private';--> statement-breakpoint
ALTER TABLE "creators" ADD COLUMN "niche" text;--> statement-breakpoint
ALTER TABLE "creators" ADD COLUMN "ownership_verification_code" text;--> statement-breakpoint
ALTER TABLE "creators" ADD COLUMN "ownership_verification_method" "ownership_verification_method";--> statement-breakpoint
ALTER TABLE "creators" ADD COLUMN "ownership_proof_url" text;--> statement-breakpoint
ALTER TABLE "creators" ADD COLUMN "ownership_verified_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "creators" ADD COLUMN "ownership_verified_by" uuid;--> statement-breakpoint
ALTER TABLE "creators" ADD COLUMN "review_rejection_reason" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "disabled_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "creators" ADD CONSTRAINT "creators_ownership_verified_by_users_id_fk" FOREIGN KEY ("ownership_verified_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;