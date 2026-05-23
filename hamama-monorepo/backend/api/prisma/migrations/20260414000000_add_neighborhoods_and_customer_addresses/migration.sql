-- Migration: add_neighborhoods_and_customer_addresses
-- Story 3.1: GPS Location Detection & Neighborhood Assignment

-- Step 1: Add missing columns to neighborhoods table
ALTER TABLE neighborhoods
  ADD COLUMN IF NOT EXISTS display_name_ar VARCHAR(100) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS center_lat      DECIMAL(9,6) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS center_lng      DECIMAL(9,6) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS radius_km       DECIMAL(5,2) NOT NULL DEFAULT 2.0,
  ADD COLUMN IF NOT EXISTS neighborhood_id UUID         NOT NULL DEFAULT gen_random_uuid(),
  ADD COLUMN IF NOT EXISTS is_active       BOOLEAN      NOT NULL DEFAULT true;

-- Step 2: Self-reference: set neighborhood_id = id for all existing rows
UPDATE neighborhoods SET neighborhood_id = id WHERE neighborhood_id = id;

-- Step 3: PostGIS spatial index on neighborhood center point
-- Requires PostGIS extension (enabled via Story 1.2 migration)
CREATE INDEX IF NOT EXISTS idx_neighborhoods_center
  ON neighborhoods
  USING GIST (ST_SetSRID(ST_MakePoint(center_lng::float8, center_lat::float8), 4326));

CREATE INDEX IF NOT EXISTS idx_neighborhoods_is_active
  ON neighborhoods (is_active);

-- Step 4: Create customer_addresses table
CREATE TABLE IF NOT EXISTS customer_addresses (
  id               UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id      UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  neighborhood_id  UUID        NOT NULL REFERENCES neighborhoods(id),
  lat              DECIMAL(9,6) NOT NULL,
  lng              DECIMAL(9,6) NOT NULL,
  label            VARCHAR(50),
  is_default       BOOLEAN     NOT NULL DEFAULT false,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_customer_addresses_customer_id
  ON customer_addresses (customer_id);

-- Step 5: Enforce at most one default address per customer (partial unique index)
CREATE UNIQUE INDEX IF NOT EXISTS idx_customer_addresses_default
  ON customer_addresses (customer_id)
  WHERE is_default = true;
