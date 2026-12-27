ALTER TABLE "bookings" ADD COLUMN "expires_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "venues" ADD COLUMN "payment_window_minutes" integer DEFAULT 240 NOT NULL;--> statement-breakpoint
ALTER TABLE "venues" ADD COLUMN "min_slots" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "venues" ADD COLUMN "max_slots" integer DEFAULT 6 NOT NULL;--> statement-breakpoint
ALTER TABLE "venues" ADD COLUMN "max_advance_days" integer DEFAULT 90 NOT NULL;