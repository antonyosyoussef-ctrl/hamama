-- Story 7.4: First-Order DelightMoment Animation
-- Adds lifetime animation flag to users, first-delivery flag to orders,
-- and a customer_coupons table for the second-order delight coupon.

-- 1. Lifetime "has seen delight animation" flag on users
ALTER TABLE "users"
  ADD COLUMN "has_seen_first_order_delight" BOOLEAN NOT NULL DEFAULT FALSE;

-- 2. First-delivery marker on orders (set exactly once per customer's first delivered order)
ALTER TABLE "orders"
  ADD COLUMN "is_first_delivered" BOOLEAN NOT NULL DEFAULT FALSE;

-- 3. Customer coupons table — one row per customer (UNIQUE enforces idempotency)
CREATE TABLE "customer_coupons" (
  "id"           UUID          NOT NULL DEFAULT gen_random_uuid(),
  "customer_id"  UUID          NOT NULL,
  "type"         VARCHAR(50)   NOT NULL DEFAULT 'second_order_delight',
  "discount_egp" DECIMAL(10,2) NOT NULL DEFAULT 20.00,
  "is_used"      BOOLEAN       NOT NULL DEFAULT FALSE,
  "created_at"   TIMESTAMPTZ   NOT NULL DEFAULT now(),
  "expires_at"   TIMESTAMPTZ,
  CONSTRAINT "customer_coupons_pkey"        PRIMARY KEY ("id"),
  CONSTRAINT "customer_coupons_customer_id_key" UNIQUE ("customer_id"),
  CONSTRAINT "customer_coupons_customer_id_fkey"
    FOREIGN KEY ("customer_id") REFERENCES "users"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE
);
