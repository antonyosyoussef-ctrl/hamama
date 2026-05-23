-- Migration: add_live_stream_sessions
-- Story 14-3: Live Kitchen Streaming
--
-- Creates:
--   live_stream_sessions — one row per merchant broadcast; tracks Agora channel, viewer counts, orders
--
-- Status flow: 'idle' → 'live' → 'ended'
-- Viewer count is authoritative in Redis (stream:{id}:viewers); synced to peak_viewers by cron.

CREATE TABLE "live_stream_sessions" (
  "id"                         UUID         NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  "merchant_id"                UUID         NOT NULL,
  "neighborhood_id"            UUID         NOT NULL,
  "status"                     VARCHAR(10)  NOT NULL DEFAULT 'idle',
  "started_at"                 TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  "ended_at"                   TIMESTAMPTZ,
  "peak_viewers"               INTEGER      NOT NULL DEFAULT 0,
  "total_orders_during_stream" INTEGER      NOT NULL DEFAULT 0,
  "save_recording"             BOOLEAN      NOT NULL DEFAULT false,
  "agora_channel_id"           VARCHAR(255) NOT NULL,
  "created_at"                 TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

  CONSTRAINT "live_stream_sessions_agora_channel_id_key" UNIQUE ("agora_channel_id"),

  CONSTRAINT "live_stream_sessions_merchant_id_fkey"
    FOREIGN KEY ("merchant_id") REFERENCES "merchants"("id") ON DELETE CASCADE,

  CONSTRAINT "live_stream_sessions_neighborhood_id_fkey"
    FOREIGN KEY ("neighborhood_id") REFERENCES "neighborhoods"("id") ON DELETE CASCADE
);

CREATE INDEX "idx_live_stream_sessions_merchant_id"
  ON "live_stream_sessions"("merchant_id");

CREATE INDEX "idx_live_stream_sessions_neighborhood_status"
  ON "live_stream_sessions"("neighborhood_id", "status");
