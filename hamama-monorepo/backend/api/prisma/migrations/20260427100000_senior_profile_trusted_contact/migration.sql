-- Story 7.5: Senior Profile — Trusted Driver Routing & Remote Notification
-- Adds trusted_contact_phone (PII) to users table.
-- is_senior already exists (added in prior story 6.6 migration).

ALTER TABLE "users"
  ADD COLUMN "trusted_contact_phone" VARCHAR(15);
