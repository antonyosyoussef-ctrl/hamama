CREATE TABLE IF NOT EXISTS driver_challenge_definitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title_ar VARCHAR(200) NOT NULL,
  description_ar VARCHAR(500) NOT NULL,
  period VARCHAR(10) NOT NULL,
  type VARCHAR(30) NOT NULL,
  target_value INTEGER NOT NULL,
  bonus_egp DECIMAL(10,2) NOT NULL,
  city_id UUID,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS driver_challenge_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id UUID NOT NULL REFERENCES drivers(id),
  challenge_id UUID NOT NULL REFERENCES driver_challenge_definitions(id),
  current_value INTEGER NOT NULL DEFAULT 0,
  completed BOOLEAN NOT NULL DEFAULT false,
  bonus_credited BOOLEAN NOT NULL DEFAULT false,
  period_start TIMESTAMPTZ NOT NULL,
  period_end TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_driver_challenge_period UNIQUE (driver_id, challenge_id, period_start)
);

CREATE INDEX IF NOT EXISTS idx_driver_challenge_def_active ON driver_challenge_definitions(is_active);
CREATE INDEX IF NOT EXISTS idx_driver_challenge_uncredited ON driver_challenge_progress(driver_id, completed, bonus_credited);
