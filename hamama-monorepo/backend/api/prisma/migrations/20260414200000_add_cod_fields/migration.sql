-- AlterTable: Add COD (Cash on Delivery) fields to orders
-- Story 4.2: Cash on Delivery Payment

ALTER TABLE "orders" ADD COLUMN "payment_status" VARCHAR(30);
ALTER TABLE "orders" ADD COLUMN "cash_collected_amount" DECIMAL(10, 2);
ALTER TABLE "orders" ADD COLUMN "cash_collected_at" TIMESTAMPTZ;
ALTER TABLE "orders" ADD COLUMN "cash_collected_by_driver_id" UUID;
