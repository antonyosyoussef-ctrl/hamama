-- Story 15-2: PII AES-256 Encryption at Rest
-- Migration: add_pii_encryption_fields
--
-- Changes:
--   1. users.phone: VarChar(15) → Text (ciphertext is ~100 chars); remove @unique constraint
--   2. users.phone_hash: new TEXT column, unique — HMAC-SHA256 for phone equality lookup
--   3. users.display_name: new TEXT column — encrypted display name
--   4. users.pii_encrypted: new BOOLEAN — true once row is encrypted by migration script
--   5. customer_addresses.raw_address: new TEXT column — encrypted human-readable address

-- 1. Drop unique constraint on phone (uniqueness is now enforced via phone_hash)
ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "users_phone_key";

-- 2. Widen phone column to TEXT to hold ciphertext
ALTER TABLE "users" ALTER COLUMN "phone" TYPE TEXT;

-- 3. Add phone_hash column (unique, nullable until migration populates it)
ALTER TABLE "users" ADD COLUMN "phone_hash" VARCHAR(100);
CREATE UNIQUE INDEX "users_phone_hash_key" ON "users"("phone_hash");

-- 4. Add display_name column
ALTER TABLE "users" ADD COLUMN "display_name" TEXT;

-- 5. Add pii_encrypted flag (false by default — encryption:migrate-existing sets to true)
ALTER TABLE "users" ADD COLUMN "pii_encrypted" BOOLEAN NOT NULL DEFAULT FALSE;

-- 6. Add raw_address column to customer_addresses
ALTER TABLE "customer_addresses" ADD COLUMN "raw_address" TEXT;
