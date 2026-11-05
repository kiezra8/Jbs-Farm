-- ============================================================
-- JBS FARM MANAGEMENT SYSTEM — MASTER SACCO DATABASE SCHEMA
-- Fully Idempotent (safe to run multiple times without errors)
--
-- Tables:
--   1. saccoMembers        — Unique member registry (568 members)
--   2. saccoYearlySavings  — Monthly savings per year (Year 1 & Year 2)
--   3. saccoInvestors      — Investment Club records (New Farmer / Money Maker)
--   4. saccoShares         — Share count per member
--   5. saccoSavings        — Total savings balance per member
--   6. saccoTransactions   — SACCO income/expense journal
-- ============================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ─── 1. saccoMembers ───────────────────────────────────────
CREATE TABLE IF NOT EXISTS "saccoMembers" (
  "id"             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "name"           TEXT NOT NULL,
  "phone"          TEXT DEFAULT '',
  "nin"            TEXT DEFAULT '',
  "photo"          TEXT DEFAULT '',
  "sheetSource"    TEXT DEFAULT 'Member',
  "category"       JSONB DEFAULT '["Saving Member"]'::jsonb,
  "correctBalance" BIGINT DEFAULT 0,
  "jan"  BIGINT DEFAULT 0,
  "feb"  BIGINT DEFAULT 0,
  "mar"  BIGINT DEFAULT 0,
  "apr"  BIGINT DEFAULT 0,
  "may"  BIGINT DEFAULT 0,
  "jun"  BIGINT DEFAULT 0,
  "jul"  BIGINT DEFAULT 0,
  "aug"  BIGINT DEFAULT 0,
  "sep"  BIGINT DEFAULT 0,
  "oct"  BIGINT DEFAULT 0,
  "nov"  BIGINT DEFAULT 0,
  "dec"  BIGINT DEFAULT 0,
  "total"        BIGINT DEFAULT 0,
  "shares"       BIGINT DEFAULT 0,
  "admin"        BIGINT DEFAULT 50000,
  "savings"      BIGINT DEFAULT 0,
  "mandatory"    BIGINT DEFAULT 0,
  "withdrawable" BIGINT DEFAULT 0,
  "requested"    BIGINT DEFAULT 0,
  "difference"   BIGINT DEFAULT 0,
  "noOfShares"   INTEGER DEFAULT 1,
  "createdAt"    TIMESTAMPTZ DEFAULT NOW()
);

-- ─── 2. saccoYearlySavings ─────────────────────────────────
CREATE TABLE IF NOT EXISTS "saccoYearlySavings" (
  "id"       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "memberId" UUID NOT NULL REFERENCES "saccoMembers"("id") ON DELETE CASCADE,
  "year"     TEXT NOT NULL,
  "jan"  BIGINT DEFAULT 0,
  "feb"  BIGINT DEFAULT 0,
  "mar"  BIGINT DEFAULT 0,
  "apr"  BIGINT DEFAULT 0,
  "may"  BIGINT DEFAULT 0,
  "jun"  BIGINT DEFAULT 0,
  "jul"  BIGINT DEFAULT 0,
  "aug"  BIGINT DEFAULT 0,
  "sep"  BIGINT DEFAULT 0,
  "oct"  BIGINT DEFAULT 0,
  "nov"  BIGINT DEFAULT 0,
  "dec"  BIGINT DEFAULT 0,
  "total"     BIGINT DEFAULT 0,
  "createdAt" TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE("memberId", "year")
);

-- ─── 3. saccoInvestors ─────────────────────────────────────
-- JBS Investment Club (Phase 1 & 2)
-- investorType is either: 'Money Maker' or 'New Farmer'
CREATE TABLE IF NOT EXISTS "saccoInvestors" (
  "id"               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "memberId"         UUID NOT NULL REFERENCES "saccoMembers"("id") ON DELETE CASCADE,
  "name"             TEXT NOT NULL,
  "investorType"     TEXT NOT NULL DEFAULT 'Money Maker'
                     CHECK ("investorType" IN ('Money Maker', 'New Farmer')),
  "investmentPhase"  TEXT DEFAULT 'Phase 1 & 2',
  "programAmount"    BIGINT DEFAULT 8000000,
  "investmentAmount" BIGINT DEFAULT 0,
  "balance"          BIGINT DEFAULT 8000000,
  "status"           TEXT DEFAULT 'PENDING' CHECK ("status" IN ('CLEARED', 'PENDING')),
  "moneyMakerAmount" BIGINT DEFAULT 0,
  "cowsPerYear"      INTEGER DEFAULT 0,
  "category"         TEXT DEFAULT 'Money Maker',
  "marketingStrategy" BOOLEAN DEFAULT FALSE,
  "createdAt"        TIMESTAMPTZ DEFAULT NOW()
);

-- ─── 4. saccoShares ────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "saccoShares" (
  "id"         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "memberId"   UUID NOT NULL REFERENCES "saccoMembers"("id") ON DELETE CASCADE,
  "shareCount" INTEGER DEFAULT 1,
  "createdAt"  TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE("memberId")
);

-- ─── 5. saccoSavings ───────────────────────────────────────
CREATE TABLE IF NOT EXISTS "saccoSavings" (
  "id"            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "memberId"      UUID NOT NULL REFERENCES "saccoMembers"("id") ON DELETE CASCADE,
  "savingAmount"  BIGINT DEFAULT 0,
  "updatedAt"     TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE("memberId")
);

-- ─── 6. saccoTransactions ──────────────────────────────────
CREATE TABLE IF NOT EXISTS "saccoTransactions" (
  "id"            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "memberId"      UUID REFERENCES "saccoMembers"("id") ON DELETE SET NULL,
  "date"          DATE NOT NULL DEFAULT CURRENT_DATE,
  "type"          TEXT NOT NULL CHECK ("type" IN ('Income', 'Expense')),
  "category"      TEXT NOT NULL DEFAULT 'General',
  "amount"        BIGINT NOT NULL DEFAULT 0,
  "description"   TEXT DEFAULT '',
  "paymentMethod" TEXT DEFAULT 'Cash',
  "isBanked"      BOOLEAN DEFAULT FALSE,
  "createdAt"     TIMESTAMPTZ DEFAULT NOW()
);

-- ─── Indexes ────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_sacco_members_name    ON "saccoMembers"("name");
CREATE INDEX IF NOT EXISTS idx_sacco_members_source  ON "saccoMembers"("sheetSource");
CREATE INDEX IF NOT EXISTS idx_yearly_member         ON "saccoYearlySavings"("memberId");
CREATE INDEX IF NOT EXISTS idx_yearly_year           ON "saccoYearlySavings"("year");
CREATE INDEX IF NOT EXISTS idx_investors_member      ON "saccoInvestors"("memberId");
CREATE INDEX IF NOT EXISTS idx_investors_type        ON "saccoInvestors"("investorType");
CREATE INDEX IF NOT EXISTS idx_investors_status      ON "saccoInvestors"("status");
CREATE INDEX IF NOT EXISTS idx_shares_member         ON "saccoShares"("memberId");
CREATE INDEX IF NOT EXISTS idx_savings_member        ON "saccoSavings"("memberId");
CREATE INDEX IF NOT EXISTS idx_transactions_date     ON "saccoTransactions"("date");

-- ─── Row Level Security (RLS) ───────────────────────────────
ALTER TABLE "saccoMembers"       ENABLE ROW LEVEL SECURITY;
ALTER TABLE "saccoYearlySavings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "saccoInvestors"     ENABLE ROW LEVEL SECURITY;
ALTER TABLE "saccoShares"        ENABLE ROW LEVEL SECURITY;
ALTER TABLE "saccoSavings"       ENABLE ROW LEVEL SECURITY;
ALTER TABLE "saccoTransactions"  ENABLE ROW LEVEL SECURITY;

-- Idempotent Policies (Drops if already exists, then creates cleanly)
DROP POLICY IF EXISTS "allow_all_saccoMembers" ON "saccoMembers";
CREATE POLICY "allow_all_saccoMembers" ON "saccoMembers" FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "allow_all_saccoYearlySavings" ON "saccoYearlySavings";
CREATE POLICY "allow_all_saccoYearlySavings" ON "saccoYearlySavings" FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "allow_all_saccoInvestors" ON "saccoInvestors";
CREATE POLICY "allow_all_saccoInvestors" ON "saccoInvestors" FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "allow_all_saccoShares" ON "saccoShares";
CREATE POLICY "allow_all_saccoShares" ON "saccoShares" FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "allow_all_saccoSavings" ON "saccoSavings";
CREATE POLICY "allow_all_saccoSavings" ON "saccoSavings" FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "allow_all_saccoTransactions" ON "saccoTransactions";
CREATE POLICY "allow_all_saccoTransactions" ON "saccoTransactions" FOR ALL USING (true) WITH CHECK (true);

-- ─── Realtime Replication (Safe & Idempotent) ───────────────
-- Checks if table is already registered in publication before adding to avoid ERROR 42710
DO $$
DECLARE
  tbl text;
BEGIN
  FOR tbl IN SELECT unnest(ARRAY['saccoMembers', 'saccoYearlySavings', 'saccoInvestors', 'saccoShares', 'saccoSavings', 'saccoTransactions'])
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables 
      WHERE pubname = 'supabase_realtime' AND tablename = tbl
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE %I', tbl);
    END IF;
  END LOOP;
END $$;
