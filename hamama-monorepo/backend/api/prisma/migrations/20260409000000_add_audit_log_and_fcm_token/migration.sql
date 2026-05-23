-- Migration: add_audit_log_and_fcm_token
-- Story 2.4: Merchant Activation via Admin Approval
-- Date: 2026-04-09

-- Add fcm_token column to users table (nullable — optional FCM registration)
ALTER TABLE "users" ADD COLUMN "fcm_token" VARCHAR(255);

-- Create audit_logs table (immutable — no UPDATE/DELETE allowed via application)
CREATE TABLE "audit_logs" (
  "id"           UUID         NOT NULL DEFAULT gen_random_uuid(),
  "action"       VARCHAR(100) NOT NULL,
  "entity_type"  VARCHAR(100) NOT NULL,
  "entity_id"    UUID         NOT NULL,
  "performed_by" UUID         NOT NULL,
  "notes"        TEXT,
  "created_at"   TIMESTAMPTZ  NOT NULL DEFAULT now(),

  CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "audit_logs_performed_by_fkey" FOREIGN KEY ("performed_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- Indexes for efficient querying
CREATE INDEX "idx_audit_log_entity"       ON "audit_logs" ("entity_type", "entity_id");
CREATE INDEX "idx_audit_log_performed_by" ON "audit_logs" ("performed_by");
