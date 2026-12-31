-- Run before the new API and dispatcher, or use the normal db:push deployment.
ALTER TABLE watches ADD COLUMN IF NOT EXISTS rooms smallint NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS room_type_id uuid REFERENCES room_types(id) ON DELETE CASCADE;

CREATE TABLE IF NOT EXISTS hotel_rate_checks (
  property_id uuid NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  stay_date date NOT NULL, rate_code rate_code NOT NULL,
  offered boolean NOT NULL, checked_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS hotel_rate_checks_key ON hotel_rate_checks(property_id,stay_date,rate_code);
