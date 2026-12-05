-- OI-26 / DB-09 follow-up migration (upgrade path).
-- Applies on top of the unchanged 20261204000000_db09_db10_spike migration.
-- Evidence-only spike schema; no production booking or payment feature.
--
-- Changes: derived 2h STUDIO buffer via buffered_until + BEFORE trigger,
-- explicit resource identity CHECK, and a nullable per-reservation quantity
-- with capacity accounted by SUM(quantity) in application transaction logic.

CREATE EXTENSION IF NOT EXISTS btree_gist;

-- ---------------------------------------------------------------------------
-- 1. Preflight: validate legacy rows before any CHECK is applied.
--    Invalid data stops the migration; no row is deleted or silently fixed.
-- ---------------------------------------------------------------------------
DO $$
DECLARE
    bad_identity integer;
    bad_time     integer;
    sample_id    uuid;
BEGIN
    SELECT count(*) INTO bad_identity
      FROM resource_reservations
     WHERE (resource_type = 'STUDIO'
            AND (studio_id IS NULL OR equipment_id IS NOT NULL))
        OR (resource_type = 'EQUIPMENT'
            AND (equipment_id IS NULL OR studio_id IS NOT NULL));

    IF bad_identity > 0 THEN
        SELECT id INTO sample_id
          FROM resource_reservations
         WHERE (resource_type = 'STUDIO'
                AND (studio_id IS NULL OR equipment_id IS NOT NULL))
            OR (resource_type = 'EQUIPMENT'
                AND (equipment_id IS NULL OR studio_id IS NOT NULL))
         ORDER BY id
         LIMIT 1;
        RAISE EXCEPTION
            'Legacy resource identity invalid for % reservation row(s), e.g. id=%: '
            'STUDIO requires studio_id set and equipment_id NULL; '
            'EQUIPMENT requires equipment_id set and studio_id NULL',
            bad_identity, sample_id;
    END IF;

    SELECT count(*) INTO bad_time
      FROM resource_reservations
     WHERE starts_at >= ends_at;

    IF bad_time > 0 THEN
        RAISE EXCEPTION
            'Legacy time order invalid for % reservation row(s): starts_at must be < ends_at',
            bad_time;
    END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 2. New nullable columns. buffered_until and quantity are populated before
--    they are constrained or used by the generated column.
-- ---------------------------------------------------------------------------
ALTER TABLE resource_reservations ADD COLUMN buffered_until timestamptz;
ALTER TABLE resource_reservations ADD COLUMN quantity integer;

-- ---------------------------------------------------------------------------
-- 3. Trigger materialises the STUDIO buffer. PostgreSQL rejects interval
--    arithmetic inside a generated column (not immutable), so the derived
--    range reads buffered_until which the trigger overwrites on every write.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION resource_reservations_set_buffered_until()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    NEW.buffered_until := CASE
        WHEN NEW.resource_type = 'STUDIO' THEN NEW.ends_at + interval '2 hours'
        ELSE NEW.ends_at
    END;
    RETURN NEW;
END $$;

CREATE TRIGGER resource_reservations_buffered_until
    BEFORE INSERT OR UPDATE ON resource_reservations
    FOR EACH ROW EXECUTE FUNCTION resource_reservations_set_buffered_until();

-- ---------------------------------------------------------------------------
-- 4. Backfill: one existing row keeps its meaning. A legacy STUDIO row keeps
--    its 2h buffer, a legacy EQUIPMENT row becomes one requested unit, and
--    STUDIO never receives an equipment quantity.
-- ---------------------------------------------------------------------------
UPDATE resource_reservations
   SET buffered_until = CASE
         WHEN resource_type = 'STUDIO' THEN ends_at + interval '2 hours'
         ELSE ends_at
       END,
       quantity = CASE
         WHEN resource_type = 'EQUIPMENT' THEN 1
         ELSE NULL
       END;

-- ---------------------------------------------------------------------------
-- 5. Drop dependent constraints EXPLICITLY before dropping their columns.
--    Do not rely on an EXCLUDE constraint being removed implicitly when the
--    generated column is dropped.
-- ---------------------------------------------------------------------------
ALTER TABLE resource_reservations
    DROP CONSTRAINT resource_reservations_studio_excl;
ALTER TABLE resource_reservations
    DROP CONSTRAINT resource_reservations_time_order;
ALTER TABLE resource_reservations
    DROP CONSTRAINT resource_reservations_blocked_covers_session;

ALTER TABLE resource_reservations DROP COLUMN active_blocked_range;
ALTER TABLE resource_reservations DROP COLUMN blocked_start;
ALTER TABLE resource_reservations DROP COLUMN blocked_end;

-- ---------------------------------------------------------------------------
-- 6. Rebuild the derived range and re-apply the studio exclusion constraint.
-- ---------------------------------------------------------------------------
ALTER TABLE resource_reservations
    ADD COLUMN active_blocked_range tstzrange GENERATED ALWAYS AS (
        CASE
            WHEN status IN ('HELD', 'CONFIRMED') AND resource_type = 'STUDIO'
                THEN tstzrange(starts_at, buffered_until, '[)')
            WHEN status IN ('HELD', 'CONFIRMED') AND resource_type = 'EQUIPMENT'
                THEN tstzrange(starts_at, ends_at, '[)')
            ELSE NULL
        END
    ) STORED;

ALTER TABLE resource_reservations ALTER COLUMN buffered_until SET NOT NULL;

ALTER TABLE resource_reservations
    ADD CONSTRAINT resource_reservations_studio_excl
    EXCLUDE USING gist (studio_id WITH =, active_blocked_range WITH &&)
    WHERE (resource_type = 'STUDIO' AND studio_id IS NOT NULL);

-- ---------------------------------------------------------------------------
-- 7. New CHECKs. STUDIO is quantity-free (NULL); EQUIPMENT requires a
--    positive integer. The NULL guard is explicit because SQL CHECK passes
--    NULL for a bare `quantity > 0` expression.
-- ---------------------------------------------------------------------------
ALTER TABLE resource_reservations
    ADD CONSTRAINT resource_reservations_time_order
    CHECK (starts_at < ends_at);

ALTER TABLE resource_reservations
    ADD CONSTRAINT resource_reservations_resource_identity
    CHECK (
        (resource_type = 'STUDIO'
            AND studio_id IS NOT NULL
            AND equipment_id IS NULL
            AND quantity IS NULL)
        OR
        (resource_type = 'EQUIPMENT'
            AND equipment_id IS NOT NULL
            AND studio_id IS NULL
            AND quantity IS NOT NULL
            AND quantity > 0)
    );
