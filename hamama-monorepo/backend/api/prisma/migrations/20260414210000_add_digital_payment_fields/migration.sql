-- AlterTable: Add Paymob digital payment fields to orders
-- Story 4.3: Vodafone Cash & InstaPay Payment

ALTER TABLE "orders" ADD COLUMN "paymob_transaction_id" VARCHAR(100);
ALTER TABLE "orders" ADD COLUMN "paymob_order_id" VARCHAR(100);
ALTER TABLE "orders" ADD COLUMN "payment_intent_token" VARCHAR(255);
