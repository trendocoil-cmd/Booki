-- Booki — database schema for Supabase (Postgres)
-- Generated from drizzle/*.sql by scripts/build-supabase-sql.mjs. Do not edit by hand.
-- Run ONCE on an empty project: Supabase → SQL Editor → New query → paste → Run.

BEGIN;

-- ── 0000_init ──
CREATE TABLE "appointments" (
	"id" text PRIMARY KEY NOT NULL,
	"business_id" text NOT NULL,
	"staff_id" text NOT NULL,
	"service_id" text NOT NULL,
	"client_id" text NOT NULL,
	"date" text NOT NULL,
	"start_min" integer NOT NULL,
	"end_min" integer NOT NULL,
	"price" integer NOT NULL,
	"status" text DEFAULT 'booked' NOT NULL,
	"source" text DEFAULT 'online' NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"group_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE "businesses" (
	"id" text PRIMARY KEY NOT NULL,
	"owner_id" text NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"phone" text DEFAULT '' NOT NULL,
	"city" text DEFAULT '' NOT NULL,
	"address" text DEFAULT '' NOT NULL,
	"about" text DEFAULT '' NOT NULL,
	"color" text DEFAULT '#4361ee' NOT NULL,
	"logo" text,
	"cover" text,
	"cover_color" text DEFAULT '#1f2a44' NOT NULL,
	"instagram" text DEFAULT '' NOT NULL,
	"waze" text DEFAULT '' NOT NULL,
	"locale" text DEFAULT 'ar' NOT NULL,
	"plan" text DEFAULT 'basic' NOT NULL,
	"trial_ends_at" timestamp with time zone NOT NULL,
	"slot_step" integer DEFAULT 15 NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "businesses_slug_unique" UNIQUE("slug")
);
CREATE TABLE "clients" (
	"id" text PRIMARY KEY NOT NULL,
	"business_id" text NOT NULL,
	"name" text NOT NULL,
	"phone" text NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE "otp_codes" (
	"id" text PRIMARY KEY NOT NULL,
	"phone" text NOT NULL,
	"code_hash" text NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE "services" (
	"id" text PRIMARY KEY NOT NULL,
	"business_id" text NOT NULL,
	"name" text NOT NULL,
	"duration_min" integer NOT NULL,
	"price" integer NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE "sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
CREATE TABLE "staff" (
	"id" text PRIMARY KEY NOT NULL,
	"business_id" text NOT NULL,
	"name" text NOT NULL,
	"color" text DEFAULT 'sky' NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE "staff_services" (
	"staff_id" text NOT NULL,
	"service_id" text NOT NULL,
	CONSTRAINT "staff_services_staff_id_service_id_pk" PRIMARY KEY("staff_id","service_id")
);
CREATE TABLE "time_off" (
	"id" text PRIMARY KEY NOT NULL,
	"staff_id" text NOT NULL,
	"date" text NOT NULL,
	"note" text DEFAULT '' NOT NULL
);
CREATE TABLE "users" (
	"id" text PRIMARY KEY NOT NULL,
	"phone" text NOT NULL,
	"name" text NOT NULL,
	"email" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_phone_unique" UNIQUE("phone")
);
CREATE TABLE "working_hours" (
	"id" text PRIMARY KEY NOT NULL,
	"staff_id" text NOT NULL,
	"weekday" integer NOT NULL,
	"start_min" integer NOT NULL,
	"end_min" integer NOT NULL
);
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_staff_id_staff_id_fk" FOREIGN KEY ("staff_id") REFERENCES "public"."staff"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_service_id_services_id_fk" FOREIGN KEY ("service_id") REFERENCES "public"."services"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "businesses" ADD CONSTRAINT "businesses_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "clients" ADD CONSTRAINT "clients_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "services" ADD CONSTRAINT "services_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "staff" ADD CONSTRAINT "staff_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "staff_services" ADD CONSTRAINT "staff_services_staff_id_staff_id_fk" FOREIGN KEY ("staff_id") REFERENCES "public"."staff"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "staff_services" ADD CONSTRAINT "staff_services_service_id_services_id_fk" FOREIGN KEY ("service_id") REFERENCES "public"."services"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "time_off" ADD CONSTRAINT "time_off_staff_id_staff_id_fk" FOREIGN KEY ("staff_id") REFERENCES "public"."staff"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "working_hours" ADD CONSTRAINT "working_hours_staff_id_staff_id_fk" FOREIGN KEY ("staff_id") REFERENCES "public"."staff"("id") ON DELETE cascade ON UPDATE no action;
CREATE INDEX "appointments_client_idx" ON "appointments" USING btree ("client_id");
CREATE INDEX "appointments_business_date" ON "appointments" USING btree ("business_id","date");
CREATE INDEX "appointments_staff_date" ON "appointments" USING btree ("staff_id","date");
CREATE INDEX "businesses_owner_idx" ON "businesses" USING btree ("owner_id");
CREATE UNIQUE INDEX "clients_business_phone" ON "clients" USING btree ("business_id","phone");
CREATE INDEX "otp_phone_idx" ON "otp_codes" USING btree ("phone","created_at");
CREATE INDEX "services_business_idx" ON "services" USING btree ("business_id");
CREATE INDEX "sessions_user_idx" ON "sessions" USING btree ("user_id");
CREATE INDEX "staff_business_idx" ON "staff" USING btree ("business_id");
CREATE UNIQUE INDEX "time_off_staff_date" ON "time_off" USING btree ("staff_id","date");
CREATE UNIQUE INDEX "working_hours_staff_day" ON "working_hours" USING btree ("staff_id","weekday");

-- ── 0001_subscriptions ──
CREATE TABLE "payments" (
	"id" text PRIMARY KEY NOT NULL,
	"business_id" text NOT NULL,
	"amount" integer NOT NULL,
	"months" integer NOT NULL,
	"plan" text NOT NULL,
	"covers_from" text NOT NULL,
	"covers_to" text NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE "businesses" ADD COLUMN "paid_until" text;
ALTER TABLE "businesses" ADD COLUMN "extra_staff" integer DEFAULT 0 NOT NULL;
ALTER TABLE "payments" ADD CONSTRAINT "payments_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE no action;
CREATE INDEX "payments_business_idx" ON "payments" USING btree ("business_id");

-- ── 0002_waitlist_contact ──
CREATE TABLE "contact_messages" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"phone" text NOT NULL,
	"email" text DEFAULT '' NOT NULL,
	"topic" text NOT NULL,
	"body" text NOT NULL,
	"handled" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE "messages" (
	"id" text PRIMARY KEY NOT NULL,
	"business_id" text,
	"phone" text NOT NULL,
	"kind" text NOT NULL,
	"body" text NOT NULL,
	"status" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE "waitlist" (
	"id" text PRIMARY KEY NOT NULL,
	"business_id" text NOT NULL,
	"name" text NOT NULL,
	"phone" text NOT NULL,
	"service_ids" text NOT NULL,
	"staff_id" text,
	"date" text NOT NULL,
	"part" text NOT NULL,
	"status" text DEFAULT 'waiting' NOT NULL,
	"token" text NOT NULL,
	"notified_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE "messages" ADD CONSTRAINT "messages_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "waitlist" ADD CONSTRAINT "waitlist_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE no action;
CREATE INDEX "messages_business_idx" ON "messages" USING btree ("business_id","created_at");
CREATE INDEX "waitlist_business_date" ON "waitlist" USING btree ("business_id","date");
CREATE UNIQUE INDEX "waitlist_token" ON "waitlist" USING btree ("token");

-- ── 0003_languages ──
ALTER TABLE "clients" ADD COLUMN "locale" text DEFAULT 'ar' NOT NULL;
ALTER TABLE "services" ADD COLUMN "name_he" text DEFAULT '' NOT NULL;
ALTER TABLE "users" ADD COLUMN "locale" text DEFAULT 'ar' NOT NULL;
ALTER TABLE "waitlist" ADD COLUMN "locale" text DEFAULT 'ar' NOT NULL;

-- ── 0004_names_passwords ──
ALTER TABLE "businesses" ADD COLUMN "name_he" text DEFAULT '' NOT NULL;
ALTER TABLE "users" ADD COLUMN "password_hash" text;
ALTER TABLE "users" ADD COLUMN "failed_logins" integer DEFAULT 0 NOT NULL;
ALTER TABLE "users" ADD COLUMN "locked_until" timestamp with time zone;

-- ── 0005_about_he ──
ALTER TABLE "businesses" ADD COLUMN "about_he" text DEFAULT '' NOT NULL;

-- ── 0006_city_address_he ──
ALTER TABLE "businesses" ADD COLUMN "city_he" text DEFAULT '' NOT NULL;
ALTER TABLE "businesses" ADD COLUMN "address_he" text DEFAULT '' NOT NULL;

-- ── 0007_staff_breaks ──
ALTER TABLE "working_hours" ADD COLUMN "break_start_min" integer;
ALTER TABLE "working_hours" ADD COLUMN "break_end_min" integer;

-- ── 0008_staff_phone ──
ALTER TABLE "staff" ADD COLUMN "phone" text DEFAULT '' NOT NULL;
CREATE INDEX "staff_phone_idx" ON "staff" USING btree ("phone");
UPDATE "staff" SET "phone" = u."phone" FROM "businesses" b JOIN "users" u ON u."id" = b."owner_id" WHERE "staff"."business_id" = b."id" AND "staff"."phone" = '' AND "staff"."id" = (SELECT s2."id" FROM "staff" s2 WHERE s2."business_id" = b."id" ORDER BY s2."sort_order", s2."created_at" LIMIT 1);

-- ── 0009_whatsapp ──
ALTER TABLE "appointments" ADD COLUMN "confirm_token" text;
ALTER TABLE "appointments" ADD COLUMN "reminder_sent_at" timestamp with time zone;
ALTER TABLE "appointments" ADD COLUMN "confirmed_at" timestamp with time zone;
ALTER TABLE "businesses" ADD COLUMN "notify_on_book" boolean DEFAULT true NOT NULL;
ALTER TABLE "businesses" ADD COLUMN "remind_hours" integer DEFAULT 24 NOT NULL;
ALTER TABLE "businesses" ADD COLUMN "auto_release" boolean DEFAULT false NOT NULL;
ALTER TABLE "businesses" ADD COLUMN "release_hours" integer DEFAULT 3 NOT NULL;
ALTER TABLE "messages" ADD COLUMN "provider_id" text;
ALTER TABLE "messages" ADD COLUMN "error" text;
CREATE INDEX "appointments_token_idx" ON "appointments" USING btree ("confirm_token");
CREATE INDEX "appointments_date_idx" ON "appointments" USING btree ("date");

-- ── 0010_rate_hits ──
CREATE TABLE "rate_hits" (
	"id" text PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE INDEX "rate_hits_key_at" ON "rate_hits" USING btree ("key","at");

-- ── security: block Supabase's public Data API ────────────────────────────
-- The app talks to Postgres directly (server side). Supabase also exposes every table in
-- "public" through its REST/GraphQL API; with RLS on and no policies, that API returns nothing.
ALTER TABLE "appointments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "businesses" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "clients" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "otp_codes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "services" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "sessions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "staff" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "staff_services" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "time_off" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "users" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "working_hours" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "payments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "contact_messages" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "messages" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "waitlist" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "rate_hits" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;

-- ── migration bookkeeping, so "npm run db:migrate" only applies newer migrations later ──
CREATE SCHEMA IF NOT EXISTS drizzle;
CREATE TABLE IF NOT EXISTS drizzle.__drizzle_migrations (id SERIAL PRIMARY KEY, hash text NOT NULL, created_at bigint);
INSERT INTO drizzle.__drizzle_migrations (hash, created_at) VALUES
('46c9f2739b6142d910f6c8162f244ec462571022512f39db3b2d82bcd69ae1d3', 1795985263644),
('7c98c163368487d84b359498103f2842f02e9bff77c9f727254da57c38ad4cb1', 1795987059674),
('7d58eddd9ddb4d93e45a5fc9869821901d4da1d188f18a12e8b4579c7d9fe8ab', 1796024581619),
('cbf2e06b6b2bc7def74e55fc08f8f9df3ab7726b9e7bf3ced10f12b0b7972594', 1796032953631),
('3918454edcba0c788e6ee0a26f12e254554e95e67e0cab9e98e9a6c4b6f4580f', 1796049230329),
('dad31bf8d3494f1131ca07fdc6db431099247bbfed9b200c574f7ee91e3ce178', 1796060530953),
('524e9cd5fc9f86f94529d30cfda42880f555a16491a58d8e66796ab37fa7cc3f', 1796060744367),
('09429a62f4adf18b7e1c92fe8592c420217b06da33753dd0e049f19c30c3fe58', 1796070617254),
('195e3740f84c434e32253307d5b2ec4ebb24cd4bb609db7bfdb4023432a06853', 1796073661121),
('e6e2fd697cbade1c2b772962c97dadf843b506fe8cad5f8d84c855fb63a31346', 1796132926884),
('00dc3e979e90ff4180fa4a0b6e34e5672d25c9ef7438203792905248c858cbdd', 1796133448332);

COMMIT;
