-- Migration: 20260507100000_add_group_cart
-- Story 11.3: Group Order — Shared Cart with Friends
-- Creates group_carts, group_cart_participants, and group_cart_items tables.
-- Max 4 participants per cart. Creator pays full amount at checkout.
-- Expires after 30 minutes of inactivity.

CREATE TABLE IF NOT EXISTS "group_carts" (
  "id"         UUID        NOT NULL DEFAULT gen_random_uuid(),
  "token"      UUID        NOT NULL DEFAULT gen_random_uuid(),
  "creator_id" UUID        NOT NULL,
  "status"     VARCHAR(20) NOT NULL DEFAULT 'open',
  "expires_at" TIMESTAMPTZ NOT NULL,
  "order_id"   UUID,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT "group_carts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "group_carts_token_key" UNIQUE ("token"),
  CONSTRAINT "group_carts_creator_id_fkey" FOREIGN KEY ("creator_id")
    REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "idx_group_carts_token"
  ON "group_carts"("token");

CREATE INDEX IF NOT EXISTS "idx_group_carts_status_expires_at"
  ON "group_carts"("status", "expires_at");

-- ─────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS "group_cart_participants" (
  "id"            UUID        NOT NULL DEFAULT gen_random_uuid(),
  "group_cart_id" UUID        NOT NULL,
  "user_id"       UUID        NOT NULL,
  "joined_at"     TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT "group_cart_participants_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "uq_group_cart_participant" UNIQUE ("group_cart_id", "user_id"),
  CONSTRAINT "group_cart_participants_group_cart_id_fkey" FOREIGN KEY ("group_cart_id")
    REFERENCES "group_carts"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "group_cart_participants_user_id_fkey" FOREIGN KEY ("user_id")
    REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "idx_group_cart_participants_cart_id"
  ON "group_cart_participants"("group_cart_id");

-- ─────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS "group_cart_items" (
  "id"            UUID        NOT NULL DEFAULT gen_random_uuid(),
  "group_cart_id" UUID        NOT NULL,
  "added_by_id"   UUID        NOT NULL,
  "product_id"    UUID        NOT NULL,
  "quantity"      INTEGER     NOT NULL DEFAULT 1,
  "created_at"    TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT "group_cart_items_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "group_cart_items_group_cart_id_fkey" FOREIGN KEY ("group_cart_id")
    REFERENCES "group_carts"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "group_cart_items_added_by_id_fkey" FOREIGN KEY ("added_by_id")
    REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "group_cart_items_product_id_fkey" FOREIGN KEY ("product_id")
    REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "idx_group_cart_items_cart_id"
  ON "group_cart_items"("group_cart_id");
