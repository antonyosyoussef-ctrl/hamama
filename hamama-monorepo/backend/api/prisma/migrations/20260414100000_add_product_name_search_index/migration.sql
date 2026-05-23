-- Story 3.4: Add btree index on products.name for search performance
-- Optimizes ILIKE 'prefix%' queries for MVP (≤500 products per zone)
CREATE INDEX idx_products_name_search ON products USING btree (lower(name) varchar_pattern_ops);
