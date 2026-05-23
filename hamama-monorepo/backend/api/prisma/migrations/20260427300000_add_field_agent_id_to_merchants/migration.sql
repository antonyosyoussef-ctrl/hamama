-- Migration: add_field_agent_id_to_merchants
-- Story 9.2: Merchant Approval Workflow
-- Stores which field agent onboarded each merchant so the admin approval queue
-- can display the onboarding agent's details alongside the application.

ALTER TABLE "merchants"
  ADD COLUMN "field_agent_id" UUID REFERENCES "users"("id") ON DELETE SET NULL;

CREATE INDEX "idx_merchants_field_agent_id" ON "merchants"("field_agent_id");
