-- A5 (MVP H2) studio + equipment catalog (additive only).
-- Builds on 20261206000000_a4_auth_sessions. Adds studios.facilities and
-- studio_operating_hours. `time` without tz is deliberate: operating hours are
-- local wall-clock; CHECK enforces same-day hours. Unique per studio + day.

ALTER TABLE studios ADD COLUMN facilities text;

CREATE TABLE studio_operating_hours (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    studio_id   uuid NOT NULL REFERENCES studios(id) ON DELETE CASCADE,
    day_of_week smallint NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
    opens_at    time NOT NULL,
    closes_at   time NOT NULL,
    CONSTRAINT studio_operating_hours_time_order CHECK (opens_at < closes_at),
    CONSTRAINT studio_operating_hours_studio_day_key UNIQUE (studio_id, day_of_week)
);
CREATE INDEX studio_operating_hours_studio_id_idx ON studio_operating_hours(studio_id);
