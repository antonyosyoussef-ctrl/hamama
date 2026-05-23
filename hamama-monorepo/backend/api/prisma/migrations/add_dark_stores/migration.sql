-- Migration: add_dark_stores
-- Story 12.7: Dark Store Pilot Fulfillment
--
-- Adds:
--   1. is_hamama_operated column to merchants (marks synthetic dark-store merchant rows)
--   2. dark_stores table
--   3. dark_store_neighborhoods join table
--   4. dark_store_inventory table + required index
--
-- Strategy: synthetic Merchant rows (is_hamama_operated=true) are created by the
-- DarkStoresService at dark-store setup time, so OrderItem / OrderPickupStop FKs
-- to merchants.id remain unchanged.

-- ── 1. Merchants: add is_hamama_operated ─────────────────────────────────────
ALTER TABLE merchants
  ADD COLUMN IF NOT EXISTS is_hamama_operated BOOLEAN NOT NULL DEFAULT FALSE;

-- ── 2. Dark Stores ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS dark_stores (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name_ar              VARCHAR(255) NOT NULL,
  city                 VARCHAR(100) NOT NULL,
  gps_lat              DECIMAL(10, 7) NOT NULL,
  gps_lng              DECIMAL(10, 7) NOT NULL,
  operating_hours_json JSONB NOT NULL,  -- { open: 'HH:MM', close: 'HH:MM' }
  is_active            BOOLEAN NOT NULL DEFAULT TRUE,
  synthetic_merchant_id UUID NOT NULL UNIQUE,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT fk_dark_stores_merchant
    FOREIGN KEY (synthetic_merchant_id) REFERENCES merchants(id)
);

CREATE INDEX IF NOT EXISTS idx_dark_stores_is_active
  ON dark_stores (is_active);

-- ── 3. Dark Store Neighborhoods (coverage join table) ─────────────────────────
CREATE TABLE IF NOT EXISTS dark_store_neighborhoods (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  dark_store_id   UUID NOT NULL,
  neighborhood_id UUID NOT NULL,

  CONSTRAINT fk_dsn_dark_store    FOREIGN KEY (dark_store_id)   REFERENCES dark_stores(id),
  CONSTRAINT fk_dsn_neighborhood  FOREIGN KEY (neighborhood_id) REFERENCES neighborhoods(id),
  CONSTRAINT uq_dark_store_neighborhood UNIQUE (dark_store_id, neighborhood_id)
);

CREATE INDEX IF NOT EXISTS idx_dark_store_neighborhoods_neighborhood_id
  ON dark_store_neighborhoods (neighborhood_id);

-- ── 4. Dark Store Inventory ───────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS dark_store_inventory (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  dark_store_id UUID NOT NULL,
  product_id    UUID NOT NULL,
  stock_level   INTEGER NOT NULL DEFAULT 0,
  is_available  BOOLEAN NOT NULL DEFAULT TRUE,
  eta_minutes   INTEGER NOT NULL DEFAULT 30,
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT fk_dsi_dark_store  FOREIGN KEY (dark_store_id) REFERENCES dark_stores(id),
  CONSTRAINT fk_dsi_product     FOREIGN KEY (product_id)    REFERENCES products(id),
  CONSTRAINT uq_dark_store_inventory UNIQUE (dark_store_id, product_id)
);

-- Required by NFR-01.4 (fast eligibility lookup)
CREATE INDEX IF NOT EXISTS idx_dark_store_inventory_product_available
  ON dark_store_inventory (product_id, is_available);
