ALTER TABLE "staff" ADD COLUMN "phone" text DEFAULT '' NOT NULL;--> statement-breakpoint
CREATE INDEX "staff_phone_idx" ON "staff" USING btree ("phone");--> statement-breakpoint
UPDATE "staff" SET "phone" = u."phone" FROM "businesses" b JOIN "users" u ON u."id" = b."owner_id" WHERE "staff"."business_id" = b."id" AND "staff"."phone" = '' AND "staff"."id" = (SELECT s2."id" FROM "staff" s2 WHERE s2."business_id" = b."id" ORDER BY s2."sort_order", s2."created_at" LIMIT 1);
