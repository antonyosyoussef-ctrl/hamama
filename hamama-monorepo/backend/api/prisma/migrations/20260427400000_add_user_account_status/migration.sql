-- Migration: Story 9.3 — Add account_status to users

-- Create enum
CREATE TYPE "account_status" AS ENUM ('active', 'suspended', 'pending');

-- Add column with default 'active' (all existing users remain active)
ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "account_status" "account_status" NOT NULL DEFAULT 'active';

-- Index for admin search by status
CREATE INDEX IF NOT EXISTS "idx_users_account_status" ON "users" ("account_status");
