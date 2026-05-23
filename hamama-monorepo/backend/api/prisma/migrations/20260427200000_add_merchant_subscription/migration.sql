-- Story 8.2: Add merchant subscription tier, status, and audit log
-- Adds subscription columns to merchants table and creates audit log table.

-- Create merchant_tier enum
CREATE TYPE "merchant_tier" AS ENUM ('trial', 'basic', 'premium');

-- Create merchant_subscription_status enum
CREATE TYPE "merchant_subscription_status" AS ENUM ('active', 'expired', 'cancelled');

-- Add subscription columns to merchants
ALTER TABLE "merchants"
  ADD COLUMN "subscription_tier"       "merchant_tier"              NOT NULL DEFAULT 'trial',
  ADD COLUMN "subscription_status"     "merchant_subscription_status" NOT NULL DEFAULT 'active',
  ADD COLUMN "trial_started_at"        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ADD COLUMN "subscription_expires_at" TIMESTAMPTZ;

-- Create merchant_subscription_audit_logs table
CREATE TABLE "merchant_subscription_audit_logs" (
  "id"            UUID        NOT NULL DEFAULT gen_random_uuid(),
  "merchant_id"   UUID        NOT NULL,
  "previous_tier" "merchant_tier" NOT NULL,
  "new_tier"      "merchant_tier" NOT NULL,
  "changed_by"    UUID,
  "reason"        VARCHAR(100) NOT NULL,
  "changed_at"    TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT "merchant_subscription_audit_logs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "idx_merchant_sub_audit_merchant_id"
  ON "merchant_subscription_audit_logs"("merchant_id");

ALTER TABLE "merchant_subscription_audit_logs"
  ADD CONSTRAINT "merchant_subscription_audit_logs_merchant_id_fkey"
  FOREIGN KEY ("merchant_id") REFERENCES "merchants"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
