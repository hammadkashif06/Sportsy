ALTER TABLE "price_rules" ADD COLUMN "unit_id" uuid;--> statement-breakpoint
ALTER TABLE "venue_photos" ADD COLUMN "unit_id" uuid;--> statement-breakpoint
ALTER TABLE "venue_units" ADD COLUMN "description" text;--> statement-breakpoint
ALTER TABLE "venue_units" ADD COLUMN "facilities" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "venues" ADD COLUMN "site" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "price_rules" ADD CONSTRAINT "price_rules_unit_id_venue_units_id_fk" FOREIGN KEY ("unit_id") REFERENCES "public"."venue_units"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "venue_photos" ADD CONSTRAINT "venue_photos_unit_id_venue_units_id_fk" FOREIGN KEY ("unit_id") REFERENCES "public"."venue_units"("id") ON DELETE cascade ON UPDATE no action;