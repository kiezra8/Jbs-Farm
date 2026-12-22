-- ============================================================
-- JB'S TEAM 100 — PUBLIC WEBSITE & MEMBER PORTAL TABLES
-- Run once in the Supabase SQL editor. Safe to re-run.
--
-- This only ADDS new tables. Existing Sacco tables are untouched.
--
--   memberApplications — sign-ups waiting for admin approval
--   memberAccounts     — portal access codes assigned by the admin
--   memberActions      — audit log: every admin action with its reason
--   chatMessages       — in-app chat between members and the admin
--   savingsGoals       — members' savings plans
--   siteMedia          — videos / images / activities on the home page
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS "memberApplications" (
  "id"              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "fullName"        TEXT NOT NULL,
  "phone"           TEXT NOT NULL,
  "email"           TEXT DEFAULT '',
  "nin"             TEXT DEFAULT '',
  "dateOfBirth"     TEXT DEFAULT '',
  "gender"          TEXT DEFAULT '',
  "address"         TEXT DEFAULT '',
  "occupation"      TEXT DEFAULT '',
  "photo"           TEXT DEFAULT '',
  "nokName"         TEXT DEFAULT '',
  "nokPhone"        TEXT DEFAULT '',
  "nokRelationship" TEXT DEFAULT '',
  "nokNin"          TEXT DEFAULT '',
  "nokPhoto"        TEXT DEFAULT '',
  "status"          TEXT NOT NULL DEFAULT 'pending'
                    CHECK ("status" IN ('pending', 'approved', 'declined')),
  "decisionReason"  TEXT DEFAULT '',
  "decidedAt"       TIMESTAMPTZ,
  "memberId"        UUID,
  "createdAt"       TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "memberAccounts" (
  "id"            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "memberId"      UUID NOT NULL UNIQUE,
  "memberName"    TEXT DEFAULT '',
  "accessCode"    TEXT NOT NULL UNIQUE,
  "status"        TEXT NOT NULL DEFAULT 'active'
                  CHECK ("status" IN ('active', 'deactivated')),
  "statusReason"  TEXT DEFAULT '',
  "applicationId" UUID,
  "lastLoginAt"   TIMESTAMPTZ,
  "createdAt"     TIMESTAMPTZ DEFAULT NOW(),
  "updatedAt"     TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "memberActions" (
  "id"            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "action"        TEXT NOT NULL,
  "reason"        TEXT NOT NULL CHECK (length(trim("reason")) > 0),
  "memberId"      UUID,
  "applicationId" UUID,
  "memberName"    TEXT DEFAULT '',
  "createdAt"     TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "chatMessages" (
  "id"           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "memberId"     UUID NOT NULL,
  "sender"       TEXT NOT NULL CHECK ("sender" IN ('member', 'admin')),
  "body"         TEXT NOT NULL,
  "readByAdmin"  BOOLEAN DEFAULT FALSE,
  "readByMember" BOOLEAN DEFAULT FALSE,
  "createdAt"    TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "savingsGoals" (
  "id"           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "memberId"     UUID NOT NULL,
  "title"        TEXT NOT NULL,
  "targetAmount" BIGINT NOT NULL DEFAULT 0,
  "targetDate"   DATE,
  "createdAt"    TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "siteMedia" (
  "id"          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "type"        TEXT NOT NULL CHECK ("type" IN ('video', 'image', 'activity')),
  "title"       TEXT NOT NULL,
  "description" TEXT DEFAULT '',
  "url"         TEXT DEFAULT '',
  "eventDate"   DATE,
  "createdAt"   TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_applications_status ON "memberApplications"("status");
CREATE INDEX IF NOT EXISTS idx_applications_phone  ON "memberApplications"("phone");
CREATE INDEX IF NOT EXISTS idx_accounts_code       ON "memberAccounts"("accessCode");
CREATE INDEX IF NOT EXISTS idx_actions_member      ON "memberActions"("memberId");
CREATE INDEX IF NOT EXISTS idx_chat_member         ON "chatMessages"("memberId", "createdAt");
CREATE INDEX IF NOT EXISTS idx_goals_member        ON "savingsGoals"("memberId");
CREATE INDEX IF NOT EXISTS idx_media_type          ON "siteMedia"("type");

-- Same access model as the existing Sacco tables (see scratch/supabase_sacco_schema.sql)
DO $$
DECLARE
  tbl text;
BEGIN
  -- siteMedia is admin-write only: its policies are in site_content_schema.sql
  FOR tbl IN SELECT unnest(ARRAY['memberApplications', 'memberAccounts', 'memberActions', 'chatMessages', 'savingsGoals'])
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', 'allow_all_' || tbl, tbl);
    EXECUTE format('DROP POLICY IF EXISTS staff_only ON %I', tbl);
    EXECUTE format('CREATE POLICY staff_only ON %I FOR ALL TO authenticated USING ((SELECT public.is_admin())) WITH CHECK ((SELECT public.is_admin()))', tbl);
    EXECUTE format('REVOKE ALL ON %I FROM anon', tbl);

    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND tablename = tbl
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE %I', tbl);
    END IF;
  END LOOP;
END $$;
