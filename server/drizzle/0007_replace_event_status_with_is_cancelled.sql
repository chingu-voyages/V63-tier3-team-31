ALTER TABLE "events" ADD COLUMN "is_cancelled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
UPDATE "events" SET "is_cancelled" = true WHERE "status" = 'cancelled';--> statement-breakpoint
ALTER TABLE "events" DROP COLUMN "status";--> statement-breakpoint
DROP TYPE "public"."event_status";
