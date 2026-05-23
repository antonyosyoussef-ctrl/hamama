-- Story 6.2: Per-Merchant Pickup Confirmation
-- Creates the order_pickup_stops table for tracking individual merchant pickup status.
-- One row per merchant per order; pickedUpAt is NULL until the driver taps استلمت من التاجر.

CREATE TABLE "order_pickup_stops" (
  "id"              UUID        NOT NULL DEFAULT gen_random_uuid(),
  "order_id"        UUID        NOT NULL,
  "merchant_id"     UUID        NOT NULL,
  "stop_order"      INTEGER     NOT NULL,
  "picked_up_at"    TIMESTAMPTZ,
  "neighborhood_id" UUID        NOT NULL,

  CONSTRAINT "order_pickup_stops_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "uq_order_pickup_stop" UNIQUE ("order_id", "merchant_id"),
  CONSTRAINT "order_pickup_stops_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE,
  CONSTRAINT "order_pickup_stops_merchant_id_fkey" FOREIGN KEY ("merchant_id") REFERENCES "merchants"("id") ON DELETE RESTRICT
);

CREATE INDEX "idx_order_pickup_stops_order_id" ON "order_pickup_stops"("order_id");
