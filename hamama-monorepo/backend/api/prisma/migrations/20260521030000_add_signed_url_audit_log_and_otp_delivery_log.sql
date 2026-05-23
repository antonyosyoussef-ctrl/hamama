-- Migration: 20260521030000_add_signed_url_audit_log_and_otp_delivery_log
-- Story 15-3: SignedUrlAuditLog — admin identity document access audit
-- Story 15-4: OtpDeliveryLog   — per-message provider delivery audit
--
-- NOTE: Driver.nationalIdUrl and Driver.selfieUrl column names are UNCHANGED
-- (they already have the right DB column names: national_id_url, selfie_url).
-- The Prisma field names are renamed in schema.prisma to nationalIdObjectKey /
-- selfieObjectKey, but no DB column rename is required.

-- ─────────────────────────────────────────────────────────────────
-- signed_url_audit_logs
-- ─────────────────────────────────────────────────────────────────
CREATE TABLE signed_url_audit_logs (
  id              UUID         NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  admin_user_id   UUID         NOT NULL REFERENCES users(id),
  driver_id       UUID         NOT NULL REFERENCES drivers(id),
  document_type   VARCHAR(20)  NOT NULL,   -- 'national_id' | 'selfie'
  generated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  expires_at      TIMESTAMPTZ  NOT NULL
);

CREATE INDEX idx_signed_url_audit_admin_user_id ON signed_url_audit_logs(admin_user_id);
CREATE INDEX idx_signed_url_audit_driver_id     ON signed_url_audit_logs(driver_id);

-- ─────────────────────────────────────────────────────────────────
-- otp_delivery_logs
-- ─────────────────────────────────────────────────────────────────
CREATE TABLE otp_delivery_logs (
  id            UUID         NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  phone_hash    VARCHAR(100) NOT NULL,   -- HMAC-SHA256 of normalised phone (PII-safe)
  provider      VARCHAR(20)  NOT NULL,   -- 'twilio' | 'vonage'
  status        VARCHAR(20)  NOT NULL,   -- 'delivered' | 'failed'
  duration_ms   INTEGER,
  error_message TEXT,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_otp_delivery_log_phone_hash       ON otp_delivery_logs(phone_hash, created_at DESC);
CREATE INDEX idx_otp_delivery_log_provider_status  ON otp_delivery_logs(provider, status, created_at);
