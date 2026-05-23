-- Migration: add_cities_and_backfill
-- Story 12.8: Multi-City Expansion Controls
--
-- Safety strategy for Neighborhood.city_id:
--   Step 1 — add nullable column
--   Step 2 — backfill all rows with the 'Greater Cairo' city
--   Step 3 — enforce NOT NULL
-- This keeps existing rows queryable throughout the migration.

-- ─── Create cities table ──────────────────────────────────────────────────────
CREATE TABLE cities (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  name_ar      VARCHAR(100) NOT NULL,
  name_en      VARCHAR(100) NOT NULL,
  launch_status VARCHAR(20) NOT NULL DEFAULT 'unlaunched',
  launched_at  TIMESTAMPTZ,
  governorate  VARCHAR(100) NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── Create city_audit_logs table ────────────────────────────────────────────
CREATE TABLE city_audit_logs (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  city_id         UUID        NOT NULL REFERENCES cities(id),
  action          VARCHAR(100) NOT NULL,
  previous_status VARCHAR(20),
  new_status      VARCHAR(20),
  performed_by    UUID        NOT NULL,
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_city_audit_logs_city_id ON city_audit_logs(city_id);

-- ─── Seed: insert Greater Cairo as the initial live city ─────────────────────
INSERT INTO cities (name_ar, name_en, launch_status, launched_at, governorate)
VALUES ('القاهرة الكبرى', 'Greater Cairo', 'live', NOW(), 'القاهرة');

-- ─── Waitlist signups table ───────────────────────────────────────────────────
CREATE TABLE waitlist_signups (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  city_id    UUID        NOT NULL REFERENCES cities(id),
  phone      VARCHAR(15),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_waitlist_signups_city_id ON waitlist_signups(city_id);

-- ─── Step 1: Add nullable city_id column to neighborhoods ────────────────────
ALTER TABLE neighborhoods ADD COLUMN city_id UUID REFERENCES cities(id);

-- ─── Step 2: Backfill all existing neighborhoods with Greater Cairo ───────────
UPDATE neighborhoods
SET city_id = (SELECT id FROM cities WHERE name_en = 'Greater Cairo' LIMIT 1);

-- ─── Step 3: Enforce NOT NULL (backfill above guarantees no NULLs) ───────────
ALTER TABLE neighborhoods ALTER COLUMN city_id SET NOT NULL;

-- ─── Index for fast city-scoped queries ──────────────────────────────────────
CREATE INDEX idx_neighborhoods_city_id ON neighborhoods(city_id);
