-- ============================================================
-- JB'S TEAM 100 — SACCO NEWS / UPDATES (members only)
-- Run once in the Supabase SQL editor. Safe to re-run.
--
-- Posts are made by the signed-in admin and are
-- shown to logged-in members between visibleFrom and visibleUntil.
-- Photos and uploaded videos are stored in the "sacco-news" storage bucket.
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- The admin is the login whose app metadata has role "admin" (set once with supabase/admin_role.sql).
CREATE OR REPLACE FUNCTION public.is_admin() RETURNS boolean
  LANGUAGE sql STABLE
  AS $$ SELECT coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false) $$;

CREATE TABLE IF NOT EXISTS "saccoNews" (
  "id"           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "title"        TEXT NOT NULL,
  "body"         TEXT DEFAULT '',
  "mediaType"    TEXT NOT NULL DEFAULT 'text' CHECK ("mediaType" IN ('text', 'images', 'video')),
  "images"       JSONB NOT NULL DEFAULT '[]'::jsonb,   -- [{ "url": "...", "path": "..." }]
  "videoUrl"     TEXT DEFAULT '',
  "videoPath"    TEXT DEFAULT '',                      -- set when the video was uploaded (not a link)
  "visibleFrom"  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "visibleUntil" TIMESTAMPTZ,                          -- NULL = no end date
  "createdAt"    TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_news_visible ON "saccoNews"("visibleFrom", "visibleUntil");

-- Anyone using the app can read posts (the app shows them only to members);
-- only the signed-in admin can create, change or delete them.
ALTER TABLE "saccoNews" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "news_read" ON "saccoNews";
CREATE POLICY "news_read" ON "saccoNews" FOR SELECT USING (true);

DROP POLICY IF EXISTS "news_admin_write" ON "saccoNews";
CREATE POLICY "news_admin_write" ON "saccoNews" FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'saccoNews') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE "saccoNews";
  END IF;
END $$;

-- ─── Storage for news photos and videos (max 50 MB per file) ─────────
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('sacco-news', 'sacco-news', true, 52428800)
ON CONFLICT (id) DO UPDATE SET public = true, file_size_limit = 52428800;

DROP POLICY IF EXISTS "sacco_news_admin_insert" ON storage.objects;
CREATE POLICY "sacco_news_admin_insert" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'sacco-news' AND public.is_admin());

DROP POLICY IF EXISTS "sacco_news_admin_delete" ON storage.objects;
CREATE POLICY "sacco_news_admin_delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'sacco-news' AND public.is_admin());
