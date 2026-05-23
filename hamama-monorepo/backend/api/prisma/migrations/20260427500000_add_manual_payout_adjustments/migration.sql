-- Story 9.5: Manual Payout Override with Audit Log
-- Adds wallet_balance_egp to merchants and creates the manual_payout_adjustments table.

-- Add wallet balance column to merchants (for merchant earning adjustments)
ALTER TABLE "merchants"
  ADD COLUMN "wallet_balance_egp" DECIMAL(10,2) NOT NULL DEFAULT 0.00;

-- Immutable audit table for manual payout overrides
CREATE TABLE "manual_payout_adjustments" (
  "id"              UUID         NOT NULL DEFAULT gen_random_uuid(),
  "target_type"     VARCHAR(20)  NOT NULL,                 -- 'driver' | 'merchant'
  "target_id"       UUID         NOT NULL,
  "admin_id"        UUID         NOT NULL,
  "amount_egp"      DECIMAL(10,2) NOT NULL,
  "reason"          VARCHAR(50)  NOT NULL,
  "notes"           TEXT         NOT NULL,
  "new_balance_egp" DECIMAL(10,2) NOT NULL,
  "created_at"      TIMESTAMPTZ  NOT NULL DEFAULT now(),

  CONSTRAINT "manual_payout_adjustments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "manual_payout_adjustments_admin_id_fkey"
    FOREIGN KEY ("admin_id") REFERENCES "users"("id")
);

CREATE INDEX "idx_manual_payout_adj_target" ON "manual_payout_adjustments"("target_type", "target_id");
CREATE INDEX "idx_manual_payout_adj_admin"  ON "manual_payout_adjustments"("admin_id");
