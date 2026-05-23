-- Migration: add_privacy_consent_and_deletion
-- Story 2.6: Privacy Consent & Data Deletion (NFR-02.7)
-- Egypt Data Protection Law No. 151/2020 compliance

-- ─── User: add consent tracking fields ───────────────────────────────────────

ALTER TABLE "users"
  ADD COLUMN "consent_version" VARCHAR(10),
  ADD COLUMN "consent_given_at" TIMESTAMPTZ,
  ADD COLUMN "deleted_at" TIMESTAMPTZ;

-- ─── DataDeletionRequest: new table ──────────────────────────────────────────

CREATE TABLE "data_deletion_requests" (
  "id"           UUID        NOT NULL DEFAULT gen_random_uuid(),
  "user_id"      UUID        NOT NULL,
  "requested_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "processed_at" TIMESTAMPTZ,
  "status"       VARCHAR(20) NOT NULL DEFAULT 'pending',

  CONSTRAINT "data_deletion_requests_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "data_deletion_requests_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id")
    ON DELETE RESTRICT
);

CREATE INDEX "idx_data_deletion_requests_user_id"
  ON "data_deletion_requests"("user_id");

CREATE INDEX "idx_data_deletion_requests_status"
  ON "data_deletion_requests"("status");
