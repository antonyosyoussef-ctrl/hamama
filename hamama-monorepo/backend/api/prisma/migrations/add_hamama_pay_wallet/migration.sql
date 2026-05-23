-- Migration: add_hamama_pay_wallet
-- Story 12.5: Hamama Pay Wallet Ledger & Top-Up
--
-- Creates:
--   wallets                — per-customer EGP balance (optimistic concurrency via version)
--   wallet_transactions    — immutable ledger rows
--   paymob_webhook_events  — audit log for every inbound Paymob webhook
--
-- MONEY: all EGP columns are NUMERIC(12,2). NEVER float. NEVER integer cents.
-- IDEMPOTENCY: paymob_transaction_id UNIQUE on wallet_transactions prevents double-credit.
-- CONCURRENCY: wallets.version for optimistic locking on balance updates.

-- ─── wallets ────────────────────────────────────────────────────────────────

CREATE TABLE "wallets" (
  "id"            UUID        NOT NULL DEFAULT gen_random_uuid(),
  "customer_id"   UUID        NOT NULL,
  "available_egp" NUMERIC(12,2) NOT NULL DEFAULT 0,
  "pending_egp"   NUMERIC(12,2) NOT NULL DEFAULT 0,
  "version"       INTEGER     NOT NULL DEFAULT 0,
  "created_at"    TIMESTAMPTZ NOT NULL DEFAULT now(),
  "updated_at"    TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT "wallets_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "wallets_customer_id_key" UNIQUE ("customer_id"),
  CONSTRAINT "wallets_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "users"("id")
);

-- ─── wallet_transactions ────────────────────────────────────────────────────

CREATE TABLE "wallet_transactions" (
  "id"                    UUID          NOT NULL DEFAULT gen_random_uuid(),
  "wallet_id"             UUID          NOT NULL,
  "type"                  VARCHAR(30)   NOT NULL,
  "status"                VARCHAR(20)   NOT NULL,
  "amount_egp"            NUMERIC(12,2) NOT NULL,
  "balance_after_egp"     NUMERIC(12,2) NOT NULL DEFAULT 0,
  "paymob_transaction_id" VARCHAR(100)  UNIQUE,
  "internal_ref"          VARCHAR(100)  NOT NULL,
  "order_id"              UUID,
  "description_ar"        VARCHAR(255)  NOT NULL,
  "created_at"            TIMESTAMPTZ   NOT NULL DEFAULT now(),

  CONSTRAINT "wallet_transactions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "wallet_transactions_internal_ref_key" UNIQUE ("internal_ref"),
  CONSTRAINT "wallet_transactions_wallet_id_fkey" FOREIGN KEY ("wallet_id") REFERENCES "wallets"("id")
);

CREATE INDEX "idx_wallet_transactions_wallet_created"
  ON "wallet_transactions" ("wallet_id", "created_at" DESC);

-- ─── paymob_webhook_events ──────────────────────────────────────────────────
-- Audit log for every inbound Paymob webhook.
-- paymob_transaction_id is nullable to allow storing rejected (unsigned) events.
-- PostgreSQL UNIQUE ignores NULLs, so multiple rejected rows with NULL are allowed.

CREATE TABLE "paymob_webhook_events" (
  "id"                    UUID         NOT NULL DEFAULT gen_random_uuid(),
  "paymob_transaction_id" VARCHAR(100) UNIQUE,
  "hmac"                  VARCHAR(255) NOT NULL,
  "raw_payload_json"      JSONB        NOT NULL,
  "processed_at"          TIMESTAMPTZ,
  "status"                VARCHAR(20)  NOT NULL,
  "reject_reason"         VARCHAR(255),
  "created_at"            TIMESTAMPTZ  NOT NULL DEFAULT now(),

  CONSTRAINT "paymob_webhook_events_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "idx_paymob_webhook_events_status"
  ON "paymob_webhook_events" ("status");
