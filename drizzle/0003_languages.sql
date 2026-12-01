ALTER TABLE "clients" ADD COLUMN "locale" text DEFAULT 'ar' NOT NULL;--> statement-breakpoint
ALTER TABLE "services" ADD COLUMN "name_he" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "locale" text DEFAULT 'ar' NOT NULL;--> statement-breakpoint
ALTER TABLE "waitlist" ADD COLUMN "locale" text DEFAULT 'ar' NOT NULL;