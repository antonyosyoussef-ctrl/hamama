-- Story 6.6: Star Driver Badge & Performance Visibility
-- Adds driver_tier enum, tier column to drivers, driver_tier_audit_logs table,
-- and is_senior flag to users for senior customer routing (AC4).

-- 1. Create driver_tier enum
CREATE TYPE "driver_tier" AS ENUM ('standard', 'star', 'vip');

-- 2. Add tier column to drivers table (default: standard)
ALTER TABLE "drivers"
  ADD COLUMN "tier" "driver_tier" NOT NULL DEFAULT 'standard';

-- 3. Add is_senior flag to users table (AC4 — senior customer routing)
ALTER TABLE "users"
  ADD COLUMN "is_senior" BOOLEAN NOT NULL DEFAULT FALSE;

-- 4. Driver tier audit log table — immutable append-only for AC5
CREATE TABLE "driver_tier_audit_logs" (
  "id"            UUID        NOT NULL DEFAULT gen_random_uuid(),
  "driver_id"     UUID        NOT NULL,
  "previous_tier" "driver_tier" NOT NULL,
  "new_tier"      "driver_tier" NOT NULL,
  "reason"        VARCHAR(100) NOT NULL,
  "changed_at"    TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT "driver_tier_audit_logs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "driver_tier_audit_logs_driver_id_fkey"
    FOREIGN KEY ("driver_id") REFERENCES "drivers"("id")
);

CREATE INDEX "idx_driver_tier_audit_log_driver_id"
  ON "driver_tier_audit_logs"("driver_id");
