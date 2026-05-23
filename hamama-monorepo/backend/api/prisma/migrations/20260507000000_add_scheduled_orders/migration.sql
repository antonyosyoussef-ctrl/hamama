-- Migration: 20260507000000_add_scheduled_orders
-- Story 11.2: Scheduled & Recurring Orders
-- Creates the scheduled_orders table for storing future-scheduled
-- and recurring orders. The cron job reads from this table every 5 min.

CREATE TABLE IF NOT EXISTS "scheduled_orders" (
  "id"                   UUID         NOT NULL DEFAULT gen_random_uuid(),
  "user_id"              UUID         NOT NULL,
  "cart_snapshot"        JSONB        NOT NULL,
  "delivery_address"     JSONB        NOT NULL,
  "payment_method"       VARCHAR(30)  NOT NULL,
  "scheduled_for"        TIMESTAMPTZ  NOT NULL,
  "is_recurring"         BOOLEAN      NOT NULL DEFAULT false,
  "recurring_day_of_week" INTEGER,
  "status"               VARCHAR(20)  NOT NULL DEFAULT 'pending',
  "triggered_order_id"   UUID,
  "created_at"           TIMESTAMPTZ  NOT NULL DEFAULT now(),
  "updated_at"           TIMESTAMPTZ  NOT NULL DEFAULT now(),

  CONSTRAINT "scheduled_orders_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "scheduled_orders_user_id_fkey" FOREIGN KEY ("user_id")
    REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "idx_scheduled_orders_user_id"
  ON "scheduled_orders"("user_id");

CREATE INDEX IF NOT EXISTS "idx_scheduled_orders_status_scheduled_for"
  ON "scheduled_orders"("status", "scheduled_for");
