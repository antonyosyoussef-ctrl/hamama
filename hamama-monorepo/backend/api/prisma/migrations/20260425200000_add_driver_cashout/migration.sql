-- Story 6.4: Instant Cashout to Vodafone Cash
-- Adds wallet balance + Vodafone Cash phone to drivers,
-- creates driver_cashout_status enum and driver_cashouts table.

-- 1. New enum for cashout status
CREATE TYPE "driver_cashout_status" AS ENUM ('pending', 'processing', 'success', 'failed');

-- 2. Add wallet fields to drivers table
ALTER TABLE "drivers"
  ADD COLUMN "vodafone_cash_phone" VARCHAR(15),
  ADD COLUMN "wallet_balance_egp"  DECIMAL(10,2) NOT NULL DEFAULT 0.00;

-- 3. Driver cashouts table
CREATE TABLE "driver_cashouts" (
  "id"                  UUID NOT NULL DEFAULT gen_random_uuid(),
  "driver_id"           UUID NOT NULL,
  "amount_egp"          DECIMAL(10,2) NOT NULL,
  "status"              "driver_cashout_status" NOT NULL DEFAULT 'pending',
  "idempotency_key"     VARCHAR(100) NOT NULL,
  "paymob_reference_id" VARCHAR(100),
  "failure_reason"      TEXT,
  "created_at"          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updated_at"          TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT "driver_cashouts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "driver_cashouts_idempotency_key_key" UNIQUE ("idempotency_key"),
  CONSTRAINT "driver_cashouts_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "drivers"("id")
);

CREATE INDEX "idx_driver_cashouts_driver_id" ON "driver_cashouts"("driver_id");
CREATE INDEX "idx_driver_cashouts_status"    ON "driver_cashouts"("status");
