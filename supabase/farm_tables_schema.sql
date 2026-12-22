-- ============================================================
-- JBS FARM — FARM TABLES MOVED FROM FIREBASE TO SUPABASE
-- Run once in the Supabase SQL editor. Safe to re-run.
--
-- Columns mirror src/services/farmTables.js exactly.
-- Every table has an "extra" JSONB column: any field the app sends that
-- is not a column below, or a value of an unexpected type, is kept there.
-- No foreign keys on purpose: milk records of animals that were removed
-- from the herd ("previous cows") must still be stored.
-- ============================================================

CREATE TABLE IF NOT EXISTS "animals" (
  "id"            TEXT PRIMARY KEY,
  "tagNumber"     TEXT,
  "name"          TEXT,
  "breed"         TEXT,
  "gender"        TEXT,
  "status"        JSONB,
  "dob"           DATE,
  "age"           JSONB,
  "weight"        DOUBLE PRECISION,
  "color"         TEXT,
  "purchaseDate"  DATE,
  "purchasePrice" DOUBLE PRECISION,
  "hasCalf"       BOOLEAN,
  "notes"         TEXT,
  "createdAt"     TIMESTAMPTZ,
  "updatedAt"     TIMESTAMPTZ,
  "extra"         JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS "healthRecords" (
  "id"         TEXT PRIMARY KEY,
  "animalId"   TEXT,
  "type"       TEXT,
  "date"       DATE,
  "diagnosis"  TEXT,
  "treatment"  TEXT,
  "vaccine"    TEXT,
  "vet"        TEXT,
  "cost"       DOUBLE PRECISION,
  "nextDue"    DATE,
  "notes"      TEXT,
  "createdAt"  TIMESTAMPTZ,
  "updatedAt"  TIMESTAMPTZ,
  "extra"      JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS "breedingRecords" (
  "id"              TEXT PRIMARY KEY,
  "animalId"        TEXT,
  "type"            TEXT,
  "date"            DATE,
  "bull"            TEXT,
  "status"          TEXT,
  "expectedCalving" DATE,
  "notes"           TEXT,
  "createdAt"       TIMESTAMPTZ,
  "updatedAt"       TIMESTAMPTZ,
  "extra"           JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS "milkRecords" (
  "id"           TEXT PRIMARY KEY,
  "animalId"     TEXT,
  "tagNumber"    TEXT,
  "animalName"   TEXT,
  "date"         DATE,
  "session"      TEXT,
  "amount"       DOUBLE PRECISION,
  "calvesAmount" DOUBLE PRECISION,
  "createdAt"    TIMESTAMPTZ,
  "updatedAt"    TIMESTAMPTZ,
  "extra"        JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS "feedInventory" (
  "id"           TEXT PRIMARY KEY,
  "feedType"     TEXT,
  "unit"         TEXT,
  "currentStock" DOUBLE PRECISION,
  "minStock"     DOUBLE PRECISION,
  "unitCost"     DOUBLE PRECISION,
  "createdAt"    TIMESTAMPTZ,
  "updatedAt"    TIMESTAMPTZ,
  "extra"        JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS "feedTransactions" (
  "id"        TEXT PRIMARY KEY,
  "feedType"  TEXT,
  "type"      TEXT,
  "date"      DATE,
  "quantity"  DOUBLE PRECISION,
  "unitCost"  DOUBLE PRECISION,
  "totalCost" DOUBLE PRECISION,
  "supplier"  TEXT,
  "notes"     TEXT,
  "createdAt" TIMESTAMPTZ,
  "updatedAt" TIMESTAMPTZ,
  "extra"     JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS "staff" (
  "id"        TEXT PRIMARY KEY,
  "name"      TEXT,
  "role"      TEXT,
  "phone"     TEXT,
  "salary"    DOUBLE PRECISION,
  "joinDate"  DATE,
  "status"    TEXT,
  "createdAt" TIMESTAMPTZ,
  "updatedAt" TIMESTAMPTZ,
  "extra"     JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS "attendance" (
  "id"        TEXT PRIMARY KEY,
  "staffId"   TEXT,
  "date"      DATE,
  "status"    TEXT,
  "notes"     TEXT,
  "createdAt" TIMESTAMPTZ,
  "updatedAt" TIMESTAMPTZ,
  "extra"     JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS "tasks" (
  "id"          TEXT PRIMARY KEY,
  "staffId"     TEXT,
  "title"       TEXT,
  "description" TEXT,
  "status"      TEXT,
  "priority"    TEXT,
  "dueDate"     DATE,
  "createdAt"   TIMESTAMPTZ,
  "updatedAt"   TIMESTAMPTZ,
  "extra"       JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS "notifications" (
  "id"        TEXT PRIMARY KEY,
  "type"      TEXT,
  "title"     TEXT,
  "message"   TEXT,
  "read"      BOOLEAN,
  "createdAt" TIMESTAMPTZ,
  "extra"     JSONB NOT NULL DEFAULT '{}'::jsonb
);

-- Key/value settings shared across devices (e.g. names of previous-herd cows)
CREATE TABLE IF NOT EXISTS "farmSettings" (
  "key"       TEXT PRIMARY KEY,
  "value"     JSONB,
  "updatedAt" TIMESTAMPTZ DEFAULT NOW()
);

-- ─── Indexes for the lookups the app does ───────────────────
CREATE INDEX IF NOT EXISTS idx_milk_date          ON "milkRecords"("date");
CREATE INDEX IF NOT EXISTS idx_milk_animal        ON "milkRecords"("animalId");
CREATE INDEX IF NOT EXISTS idx_milk_animal_date   ON "milkRecords"("animalId", "date");
CREATE INDEX IF NOT EXISTS idx_animals_tag        ON "animals"("tagNumber");
CREATE INDEX IF NOT EXISTS idx_health_animal      ON "healthRecords"("animalId");
CREATE INDEX IF NOT EXISTS idx_health_date        ON "healthRecords"("date");
CREATE INDEX IF NOT EXISTS idx_breeding_animal    ON "breedingRecords"("animalId");
CREATE INDEX IF NOT EXISTS idx_feedtx_type_date   ON "feedTransactions"("feedType", "date");
CREATE INDEX IF NOT EXISTS idx_attendance_staff   ON "attendance"("staffId", "date");
CREATE INDEX IF NOT EXISTS idx_tasks_staff        ON "tasks"("staffId");

-- ─── Same access model as the existing Sacco tables + realtime ─
DO $$
DECLARE
  tbl text;
BEGIN
  FOR tbl IN SELECT unnest(ARRAY['animals', 'healthRecords', 'breedingRecords', 'milkRecords', 'feedInventory', 'feedTransactions', 'staff', 'attendance', 'tasks', 'notifications', 'farmSettings'])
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
