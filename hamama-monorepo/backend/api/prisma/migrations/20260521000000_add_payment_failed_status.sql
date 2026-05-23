-- Story 15-1: Add payment_failed to order_status enum
-- Distinct from 'cancelled' — payment_failed = gateway failure, not customer action

ALTER TYPE "order_status" ADD VALUE IF NOT EXISTS 'payment_failed';

-- Add index on orders(status) if not already present (used by admin dashboard filter)
CREATE INDEX IF NOT EXISTS "idx_orders_status" ON "orders" ("status");
