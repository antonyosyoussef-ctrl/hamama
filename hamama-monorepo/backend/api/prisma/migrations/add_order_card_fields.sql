-- Story 14-1: International Card Payments — add masked_card and card_brand columns
ALTER TABLE orders ADD COLUMN IF NOT EXISTS masked_card VARCHAR(20);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS card_brand VARCHAR(20);
