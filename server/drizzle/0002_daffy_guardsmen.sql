CREATE TYPE "public"."promotional_source" AS ENUM('Email', 'Referral', 'Website', 'Social Media');--> statement-breakpoint
ALTER TABLE "attendees" ADD COLUMN "promotional_source" "promotional_source";--> statement-breakpoint
CREATE UNIQUE INDEX "attendees_event_normalized_name_idx" ON "attendees" USING btree ("event_id",lower(btrim("name")));--> statement-breakpoint
CREATE UNIQUE INDEX "attendees_event_normalized_email_idx" ON "attendees" USING btree ("event_id",lower(btrim("email"))) WHERE "attendees"."email" IS NOT NULL;