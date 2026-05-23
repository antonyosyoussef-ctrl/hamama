-- Story 12.6: Add wallet_reservation_ref to orders table
-- Nullable VARCHAR(100) — only populated for hamama_pay orders.
ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS wallet_reservation_ref VARCHAR(100);
