-- Migration: add_recipes_and_ingredients
-- Story 12.2: Recipe-to-Cart Bundles

CREATE TABLE recipes (
  id               UUID         NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  title_ar         VARCHAR(255) NOT NULL,
  servings         INTEGER      NOT NULL DEFAULT 2,
  prep_time_minutes INTEGER     NOT NULL,
  hero_image_url   TEXT,
  is_active        BOOLEAN      NOT NULL DEFAULT true,
  neighborhood_id  UUID,        -- NULL means global (all neighborhoods)
  created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE recipe_ingredients (
  id                   UUID         NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  recipe_id            UUID         NOT NULL REFERENCES recipes(id),
  name_ar              VARCHAR(255) NOT NULL,
  quantity_label_ar    VARCHAR(100) NOT NULL,
  suggested_product_id UUID,        -- nullable soft hint
  is_optional          BOOLEAN      NOT NULL DEFAULT false
);

CREATE INDEX idx_recipes_is_active           ON recipes(is_active);
CREATE INDEX idx_recipe_ingredients_recipe_id ON recipe_ingredients(recipe_id);
