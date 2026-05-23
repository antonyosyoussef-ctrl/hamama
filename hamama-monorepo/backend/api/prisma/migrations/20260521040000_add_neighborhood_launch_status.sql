-- Story 15-6: Add neighborhood launch status and launch log table
-- Migration: 20260521040000_add_neighborhood_launch_status.sql

-- Add neighborhood_status column with default 'pre-launch'
ALTER TABLE neighborhoods
  ADD COLUMN IF NOT EXISTS neighborhood_status VARCHAR(20) NOT NULL DEFAULT 'pre-launch';

-- Create neighborhood_launch_logs table
CREATE TABLE IF NOT EXISTS neighborhood_launch_logs (
  id                UUID        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  neighborhood_id   UUID        NOT NULL REFERENCES neighborhoods(id),
  launched_by       UUID        NOT NULL REFERENCES users(id),
  launched_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  merchant_count    INTEGER     NOT NULL DEFAULT 0,
  driver_count      INTEGER     NOT NULL DEFAULT 0,
  product_count     INTEGER     NOT NULL DEFAULT 0,
  waitlist_notified BOOLEAN     NOT NULL DEFAULT false
);

CREATE INDEX IF NOT EXISTS idx_neighborhood_launch_log_neighborhood_id
  ON neighborhood_launch_logs(neighborhood_id);
