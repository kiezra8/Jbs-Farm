-- ============================================================
-- JB'S TEAM 100 — WHO THE ADMIN IS
-- Run once in the Supabase SQL editor. Safe to re-run.
--
-- The website and the farm system no longer contain the admin's email.
-- Instead, the admin is the Supabase login that carries role "admin"
-- in its app metadata. Only the database can set that role; a user
-- cannot give it to themselves.
--
-- BEFORE RUNNING: on the line marked ▶ below, replace
-- YOUR-ADMIN-EMAIL with the admin's email address (keep the quotes).
-- The login must already exist under Authentication → Users.
--
-- After running: sign out of the website and sign in again.
-- ============================================================

-- 1. The check used by every admin-only rule
CREATE OR REPLACE FUNCTION public.is_admin() RETURNS boolean
  LANGUAGE sql STABLE
  AS $$ SELECT coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false) $$;

-- 2. Give the admin login the admin role
UPDATE auth.users
SET raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role": "admin"}'::jsonb
WHERE lower(email) = lower('YOUR-ADMIN-EMAIL');   -- ▶ put the admin's email here

-- Shows which login now has the role (should be exactly one row)
SELECT email, raw_app_meta_data ->> 'role' AS role FROM auth.users WHERE raw_app_meta_data ->> 'role' = 'admin';

-- 3. Admin-only rules now check the role instead of an email
DO $$
DECLARE
  tbl text;
BEGIN
  FOR tbl IN SELECT unnest(ARRAY['siteMedia', 'saccoLeaders'])
  LOOP
    IF to_regclass(format('public.%I', tbl)) IS NOT NULL THEN
      EXECUTE format('DROP POLICY IF EXISTS %I ON %I', 'admin_write_' || tbl, tbl);
      EXECUTE format('CREATE POLICY %I ON %I FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin())', 'admin_write_' || tbl, tbl);
    END IF;
  END LOOP;
  IF to_regclass('public."saccoNews"') IS NOT NULL THEN
    DROP POLICY IF EXISTS "news_admin_write" ON "saccoNews";
    CREATE POLICY "news_admin_write" ON "saccoNews" FOR ALL TO authenticated
      USING (public.is_admin()) WITH CHECK (public.is_admin());
  END IF;
END $$;

DROP POLICY IF EXISTS "site_media_admin_insert" ON storage.objects;
CREATE POLICY "site_media_admin_insert" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'site-media' AND public.is_admin());
DROP POLICY IF EXISTS "site_media_admin_delete" ON storage.objects;
CREATE POLICY "site_media_admin_delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'site-media' AND public.is_admin());

DROP POLICY IF EXISTS "sacco_news_admin_insert" ON storage.objects;
CREATE POLICY "sacco_news_admin_insert" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'sacco-news' AND public.is_admin());
DROP POLICY IF EXISTS "sacco_news_admin_delete" ON storage.objects;
CREATE POLICY "sacco_news_admin_delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'sacco-news' AND public.is_admin());
