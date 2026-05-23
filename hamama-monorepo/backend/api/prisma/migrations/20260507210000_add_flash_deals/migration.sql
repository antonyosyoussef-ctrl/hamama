-- Story 11.5: Merchant Flash Deals (عروض فلاش)
-- Applied via: psql $DATABASE_URL < migration.sql && pnpm prisma migrate resolve --applied 20260507210000_add_flash_deals

CREATE TABLE IF NOT EXISTS flash_deals (
    id               UUID        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    merchant_id      UUID        NOT NULL REFERENCES merchants(id),
    product_id       UUID        NOT NULL REFERENCES products(id),
    discount_percent INTEGER     NOT NULL CHECK (discount_percent BETWEEN 10 AND 70),
    original_price   NUMERIC(10, 2) NOT NULL,
    deal_price       NUMERIC(10, 2) NOT NULL,
    note             VARCHAR(60),
    status           VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'expired', 'cancelled')),
    starts_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at       TIMESTAMPTZ NOT NULL,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_flash_deals_merchant_status  ON flash_deals (merchant_id, status);
CREATE INDEX IF NOT EXISTS idx_flash_deals_product_status   ON flash_deals (product_id, status);
CREATE INDEX IF NOT EXISTS idx_flash_deals_expiry_status    ON flash_deals (expires_at, status);
