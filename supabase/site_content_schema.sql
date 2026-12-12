-- ============================================================
-- JB'S TEAM 100 — WEBSITE CONTENT MANAGED BY THE ADMIN
-- Run once in the Supabase SQL editor (after member_portal_schema.sql). Safe to re-run.
--
--   siteMedia    — "Life at the SACCO": videos, photos and activities
--   saccoLeaders — "About the SACCO": chairman, manager and secretary
--   storage bucket "site-media" — photos and videos uploaded by the admin
--
-- Everyone can view this content; only the signed-in admin can change it.
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- The admin is the login whose app metadata has role "admin" (set once with supabase/admin_role.sql).
CREATE OR REPLACE FUNCTION public.is_admin() RETURNS boolean
  LANGUAGE sql STABLE
  AS $$ SELECT coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false) $$;

CREATE TABLE IF NOT EXISTS "siteMedia" (
  "id"          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "type"        TEXT NOT NULL CHECK ("type" IN ('video', 'image', 'activity')),
  "title"       TEXT NOT NULL,
  "description" TEXT DEFAULT '',
  "url"         TEXT DEFAULT '',
  "eventDate"   DATE,
  "createdAt"   TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE "siteMedia" ADD COLUMN IF NOT EXISTS "path" TEXT DEFAULT '';  -- storage file, when uploaded

CREATE TABLE IF NOT EXISTS "saccoLeaders" (
  "role"      TEXT PRIMARY KEY CHECK ("role" IN ('chairman', 'manager', 'secretary')),
  "name"      TEXT DEFAULT '',
  "message"   TEXT DEFAULT '',
  "photoUrl"  TEXT DEFAULT '',
  "photoPath" TEXT DEFAULT '',
  "updatedAt" TIMESTAMPTZ DEFAULT NOW()
);

DO $$
DECLARE
  tbl text;
BEGIN
  FOR tbl IN SELECT unnest(ARRAY['siteMedia', 'saccoLeaders'])
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', 'allow_all_' || tbl, tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', 'read_' || tbl, tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', 'admin_write_' || tbl, tbl);
    EXECUTE format('CREATE POLICY %I ON %I FOR SELECT USING (true)', 'read_' || tbl, tbl);
    EXECUTE format($p$CREATE POLICY %I ON %I FOR ALL TO authenticated
      USING (public.is_admin())
      WITH CHECK (public.is_admin())$p$, 'admin_write_' || tbl, tbl);
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = tbl) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE %I', tbl);
    END IF;
  END LOOP;
END $$;

-- ─── Storage for website photos and videos (max 50 MB per file) ─────────
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('site-media', 'site-media', true, 52428800)
ON CONFLICT (id) DO UPDATE SET public = true, file_size_limit = 52428800;

DROP POLICY IF EXISTS "site_media_admin_insert" ON storage.objects;
CREATE POLICY "site_media_admin_insert" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'site-media' AND public.is_admin());

DROP POLICY IF EXISTS "site_media_admin_delete" ON storage.objects;
CREATE POLICY "site_media_admin_delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'site-media' AND public.is_admin());
