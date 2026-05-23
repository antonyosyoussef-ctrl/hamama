-- Story 7.1: Driver Identity Card Before Arrival
-- Adds customer-visible identity fields to the drivers table.
-- profilePhotoUrl is a public photo separate from the private selfieUrl (identity verification).

ALTER TABLE "drivers"
  ADD COLUMN "first_name"          VARCHAR(100),
  ADD COLUMN "vehicle_description" VARCHAR(255),
  ADD COLUMN "profile_photo_url"   TEXT,
  ADD COLUMN "avg_rating"          DECIMAL(3, 2);

-- Constrain avg_rating to valid range 1–5 (checked at app layer too)
ALTER TABLE "drivers"
  ADD CONSTRAINT "chk_driver_avg_rating" CHECK ("avg_rating" >= 1.00 AND "avg_rating" <= 5.00);
