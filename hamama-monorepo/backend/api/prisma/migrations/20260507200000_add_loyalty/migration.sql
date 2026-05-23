-- Migration: 20260507200000_add_loyalty
-- Story 11.4: حمامة بوينتس — Loyalty Points System
-- Creates loyalty_accounts and loyalty_transactions tables.
-- Also adds loyalty_discount_egp column to orders.

-- ─────────────────────────────────────────────────────────────────
-- LOYALTY ACCOUNTS
-- One per customer; created lazily on first delivered order.
-- ─────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS "loyalty_accounts" (
  "id"            UUID        NOT NULL DEFAULT gen_random_uuid(),
  "user_id"       UUID        NOT NULL,
  "balance"       INTEGER     NOT NULL DEFAULT 0,
  "last_order_at" TIMESTAMPTZ,
  "created_at"    TIMESTAMPTZ NOT NULL DEFAULT now(),
  "updated_at"    TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT "loyalty_accounts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "loyalty_accounts_user_id_key" UNIQUE ("user_id"),
  CONSTRAINT "loyalty_accounts_user_id_fkey" FOREIGN KEY ("user_id")
    REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "idx_loyalty_accounts_user_id"
  ON "loyalty_accounts"("user_id");

-- ─────────────────────────────────────────────────────────────────
-- LOYALTY TRANSACTIONS
-- Immutable audit trail.
-- amount: positive = earned; negative = redeemed.
-- ─────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS "loyalty_transactions" (
  "id"                  UUID        NOT NULL DEFAULT gen_random_uuid(),
  "loyalty_account_id"  UUID        NOT NULL,
  "type"                VARCHAR(20) NOT NULL,  -- earned | redeemed | expired
  "amount"              INTEGER     NOT NULL,
  "order_id"            UUID,
  "note"                VARCHAR(255),
  "created_at"          TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT "loyalty_transactions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "loyalty_transactions_account_fkey" FOREIGN KEY ("loyalty_account_id")
    REFERENCES "loyalty_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "idx_loyalty_tx_account_id"
  ON "loyalty_transactions"("loyalty_account_id");

CREATE INDEX IF NOT EXISTS "idx_loyalty_tx_order_id"
  ON "loyalty_transactions"("order_id");

-- ─────────────────────────────────────────────────────────────────
-- ADD loyalty_discount_egp TO orders
-- Stores how many EGP of loyalty points were applied as a discount.
-- ─────────────────────────────────────────────────────────────────

ALTER TABLE "orders"
  ADD COLUMN IF NOT EXISTS "loyalty_discount_egp" DECIMAL(10,2);
