-- Migration: 20260403000000_init
-- Story 1.2: PostgreSQL Database Schema with Multi-Tenancy
-- Hamama Platform — Generated: 2026-04-03

-- ─────────────────────────────────────────────────────────────────
-- EXTENSIONS (must be first)
-- ─────────────────────────────────────────────────────────────────

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "postgis";

-- ─────────────────────────────────────────────────────────────────
-- ENUM — order_status
-- ─────────────────────────────────────────────────────────────────

CREATE TYPE "order_status" AS ENUM (
  'pending',
  'accepted',
  'preparing',
  'ready',
  'picked_up',
  'delivered',
  'cancelled'
);

-- ─────────────────────────────────────────────────────────────────
-- TABLE: neighborhoods
-- ─────────────────────────────────────────────────────────────────

CREATE TABLE "neighborhoods" (
  "id"            UUID            NOT NULL DEFAULT gen_random_uuid(),
  "name"          VARCHAR(255)    NOT NULL,
  "launch_status" VARCHAR(50)     NOT NULL DEFAULT 'pending',
  "created_at"    TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
  CONSTRAINT "neighborhoods_pkey" PRIMARY KEY ("id")
);

-- ─────────────────────────────────────────────────────────────────
-- TABLE: users
-- ─────────────────────────────────────────────────────────────────

CREATE TABLE "users" (
  "id"              UUID          NOT NULL DEFAULT gen_random_uuid(),
  "phone"           VARCHAR(15)   NOT NULL,
  "role"            VARCHAR(20)   NOT NULL,
  "neighborhood_id" UUID          NOT NULL,
  "created_at"      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  CONSTRAINT "users_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "users_neighborhood_id_fkey" FOREIGN KEY ("neighborhood_id") REFERENCES "neighborhoods" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "users_phone_key" ON "users"("phone");

-- ─────────────────────────────────────────────────────────────────
-- TABLE: merchants
-- ─────────────────────────────────────────────────────────────────

CREATE TABLE "merchants" (
  "id"              UUID                        NOT NULL DEFAULT gen_random_uuid(),
  "user_id"         UUID                        NOT NULL,
  "name"            VARCHAR(255)                NOT NULL,
  "gps_location"    GEOMETRY(POINT, 4326),
  "is_active"       BOOLEAN                     NOT NULL DEFAULT false,
  "neighborhood_id" UUID                        NOT NULL,
  "created_at"      TIMESTAMPTZ                 NOT NULL DEFAULT NOW(),
  CONSTRAINT "merchants_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "merchants_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "merchants_neighborhood_id_fkey" FOREIGN KEY ("neighborhood_id") REFERENCES "neighborhoods" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "merchants_user_id_key" ON "merchants"("user_id");
CREATE INDEX "idx_merchants_neighborhood_id" ON "merchants"("neighborhood_id");

-- ─────────────────────────────────────────────────────────────────
-- TABLE: drivers
-- ─────────────────────────────────────────────────────────────────

CREATE TABLE "drivers" (
  "id"              UUID          NOT NULL DEFAULT gen_random_uuid(),
  "user_id"         UUID          NOT NULL,
  "national_id_url" TEXT,
  "selfie_url"      TEXT,
  "is_verified"     BOOLEAN       NOT NULL DEFAULT false,
  "neighborhood_id" UUID          NOT NULL,
  "created_at"      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  CONSTRAINT "drivers_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "drivers_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "drivers_neighborhood_id_fkey" FOREIGN KEY ("neighborhood_id") REFERENCES "neighborhoods" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "drivers_user_id_key" ON "drivers"("user_id");

-- ─────────────────────────────────────────────────────────────────
-- TABLE: products
-- ─────────────────────────────────────────────────────────────────

CREATE TABLE "products" (
  "id"              UUID            NOT NULL DEFAULT gen_random_uuid(),
  "merchant_id"     UUID            NOT NULL,
  "name"            VARCHAR(255)    NOT NULL,
  "category"        VARCHAR(100)    NOT NULL,
  "price"           DECIMAL(10, 2)  NOT NULL,
  "is_available"    BOOLEAN         NOT NULL DEFAULT true,
  "neighborhood_id" UUID            NOT NULL,
  "created_at"      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
  "updated_at"      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
  CONSTRAINT "products_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "products_merchant_id_fkey" FOREIGN KEY ("merchant_id") REFERENCES "merchants" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "products_neighborhood_id_fkey" FOREIGN KEY ("neighborhood_id") REFERENCES "neighborhoods" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "idx_products_neighborhood_id" ON "products"("neighborhood_id");
CREATE INDEX "idx_products_category"        ON "products"("category");
CREATE INDEX "idx_products_is_available"    ON "products"("is_available");

-- ─────────────────────────────────────────────────────────────────
-- TABLE: orders
-- ─────────────────────────────────────────────────────────────────

CREATE TABLE "orders" (
  "id"              UUID            NOT NULL DEFAULT gen_random_uuid(),
  "status"          "order_status"  NOT NULL DEFAULT 'pending',
  "customer_id"     UUID            NOT NULL,
  "driver_id"       UUID,
  "neighborhood_id" UUID            NOT NULL,
  "payment_method"  VARCHAR(20)     NOT NULL,
  "total_amount"    DECIMAL(10, 2)  NOT NULL,
  "created_at"      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
  "updated_at"      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
  CONSTRAINT "orders_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "orders_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "orders_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "drivers" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "orders_neighborhood_id_fkey" FOREIGN KEY ("neighborhood_id") REFERENCES "neighborhoods" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "idx_orders_neighborhood_id" ON "orders"("neighborhood_id");
CREATE INDEX "idx_orders_status"          ON "orders"("status");

-- ─────────────────────────────────────────────────────────────────
-- TABLE: order_items
-- ─────────────────────────────────────────────────────────────────

CREATE TABLE "order_items" (
  "id"              UUID            NOT NULL DEFAULT gen_random_uuid(),
  "order_id"        UUID            NOT NULL,
  "product_id"      UUID            NOT NULL,
  "merchant_id"     UUID            NOT NULL,
  "quantity"        INTEGER         NOT NULL,
  "unit_price"      DECIMAL(10, 2)  NOT NULL,
  "product_name"    VARCHAR(255)    NOT NULL,
  "neighborhood_id" UUID            NOT NULL,
  CONSTRAINT "order_items_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "order_items_order_id_fkey"   FOREIGN KEY ("order_id")   REFERENCES "orders"   ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "order_items_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "order_items_merchant_id_fkey" FOREIGN KEY ("merchant_id") REFERENCES "merchants" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "idx_order_items_order_id"       ON "order_items"("order_id");
CREATE INDEX "idx_order_items_neighborhood_id" ON "order_items"("neighborhood_id");

-- ─────────────────────────────────────────────────────────────────
-- TABLE: order_status_history — Full audit trail
-- ─────────────────────────────────────────────────────────────────

CREATE TABLE "order_status_history" (
  "id"          UUID            NOT NULL DEFAULT gen_random_uuid(),
  "order_id"    UUID            NOT NULL,
  "from_status" "order_status",
  "to_status"   "order_status"  NOT NULL,
  "changed_by"  UUID            NOT NULL,
  "changed_at"  TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
  CONSTRAINT "order_status_history_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "order_status_history_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  -- CHECK constraint prevents invalid order_status transitions
  CONSTRAINT "chk_valid_status_transition" CHECK (
    (from_status IS NULL         AND to_status = 'pending')   OR
    (from_status = 'pending'     AND to_status IN ('accepted',   'cancelled')) OR
    (from_status = 'accepted'    AND to_status IN ('preparing',  'cancelled')) OR
    (from_status = 'preparing'   AND to_status IN ('ready',      'cancelled')) OR
    (from_status = 'ready'       AND to_status IN ('picked_up',  'cancelled')) OR
    (from_status = 'picked_up'   AND to_status = 'delivered')
    -- 'delivered' and 'cancelled' are terminal — no further transitions allowed
  )
);

CREATE INDEX "idx_order_status_history_order_id" ON "order_status_history"("order_id");
