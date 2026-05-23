-- Migration: add_corporate_accounts
-- Story 12.4: B2B Corporate Catering Accounts
-- Creates corporate_accounts, corporate_members tables.
-- Extends orders with corporate_account_id, delivery_window, participant_count.

-- ─── Corporate Accounts ────────────────────────────────────────────────────────

CREATE TABLE "corporate_accounts" (
  "id"                      UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_name"            VARCHAR(255) NOT NULL,
  "tax_ref"                 VARCHAR(100),
  "billing_ref"             VARCHAR(100),
  "office_address"          TEXT NOT NULL,
  "contact_phone"           VARCHAR(15) NOT NULL,
  "default_neighborhood_id" UUID NOT NULL,
  "limits_json"             JSONB NOT NULL,
  "is_active"               BOOLEAN NOT NULL DEFAULT TRUE,
  "created_at"              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updated_at"              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT "corporate_accounts_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "idx_corporate_accounts_is_active" ON "corporate_accounts" ("is_active");

-- ─── Corporate Members ─────────────────────────────────────────────────────────

CREATE TABLE "corporate_members" (
  "id"                   UUID NOT NULL DEFAULT gen_random_uuid(),
  "corporate_account_id" UUID NOT NULL,
  "customer_id"          UUID NOT NULL,
  "role"                 VARCHAR(20) NOT NULL,
  "invited_at"           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "accepted_at"          TIMESTAMPTZ,
  CONSTRAINT "corporate_members_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "uq_corporate_member" UNIQUE ("corporate_account_id", "customer_id"),
  CONSTRAINT "corporate_members_corporate_account_id_fkey"
    FOREIGN KEY ("corporate_account_id") REFERENCES "corporate_accounts" ("id") ON DELETE CASCADE,
  CONSTRAINT "corporate_members_customer_id_fkey"
    FOREIGN KEY ("customer_id") REFERENCES "users" ("id") ON DELETE CASCADE
);

CREATE INDEX "idx_corporate_members_customer_id" ON "corporate_members" ("customer_id");
CREATE INDEX "idx_corporate_members_account_id" ON "corporate_members" ("corporate_account_id");

-- ─── Extend Orders ────────────────────────────────────────────────────────────
-- All columns nullable to preserve existing MVP order paths (Story guardrail).

ALTER TABLE "orders"
  ADD COLUMN "corporate_account_id" UUID,
  ADD COLUMN "delivery_window"      VARCHAR(50),
  ADD COLUMN "participant_count"    INTEGER;

ALTER TABLE "orders"
  ADD CONSTRAINT "orders_corporate_account_id_fkey"
    FOREIGN KEY ("corporate_account_id") REFERENCES "corporate_accounts" ("id") ON DELETE SET NULL;

CREATE INDEX "idx_orders_corporate_account_id" ON "orders" ("corporate_account_id");
