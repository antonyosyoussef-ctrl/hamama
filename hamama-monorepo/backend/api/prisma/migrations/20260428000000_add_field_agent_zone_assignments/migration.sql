-- Story 9.6: Field Agent Zone Assignment
-- Creates field_agent_neighborhoods join table for allowed zones.

CREATE TABLE "field_agent_neighborhoods" (
  "id"              UUID        NOT NULL DEFAULT gen_random_uuid(),
  "agent_id"        UUID        NOT NULL,   -- User.id with role='field_agent'
  "neighborhood_id" UUID        NOT NULL,
  "assigned_at"     TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT "field_agent_neighborhoods_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "field_agent_neighborhoods_agent_id_fkey"
    FOREIGN KEY ("agent_id") REFERENCES "users"("id"),
  CONSTRAINT "field_agent_neighborhoods_neighborhood_id_fkey"
    FOREIGN KEY ("neighborhood_id") REFERENCES "neighborhoods"("id"),
  CONSTRAINT "field_agent_neighborhoods_agent_neighborhood_uq"
    UNIQUE ("agent_id", "neighborhood_id")
);

CREATE INDEX "idx_fa_neighborhoods_agent_id"         ON "field_agent_neighborhoods"("agent_id");
CREATE INDEX "idx_fa_neighborhoods_neighborhood_id"  ON "field_agent_neighborhoods"("neighborhood_id");
