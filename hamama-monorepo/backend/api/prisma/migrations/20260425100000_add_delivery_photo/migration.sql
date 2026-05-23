-- Story 6.3: Delivery Photo Confirmation
-- Adds delivery_photo_url column to orders table.
-- Stores the private GCS storage path (e.g. 'orders/{id}/delivery-photo.jpg').
-- Signed URLs are generated on-demand for admin access only; the raw path is never
-- returned to drivers or customers.

ALTER TABLE "orders" ADD COLUMN "delivery_photo_url" TEXT;
