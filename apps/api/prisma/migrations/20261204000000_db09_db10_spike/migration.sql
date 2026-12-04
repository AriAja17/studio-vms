-- DB-09 / DB-10 technical spike migration.
-- Evidence-only schema. No production booking or payment feature is implemented.
-- Reviewed SQL is required because Prisma cannot express:
--   btree_gist, generated active range, EXCLUDE, and the CHECK XOR below.

CREATE EXTENSION IF NOT EXISTS btree_gist;

-- ---------------------------------------------------------------------------
-- DB-09: one authoritative reservation source for holds AND confirmed booking
-- ---------------------------------------------------------------------------

CREATE TYPE reservation_resource_type AS ENUM ('STUDIO', 'EQUIPMENT');
CREATE TYPE reservation_status AS ENUM ('HELD', 'CONFIRMED', 'CANCELLED', 'EXPIRED');

CREATE TABLE resource_reservations (
    id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    resource_type     reservation_resource_type NOT NULL,
    studio_id         uuid,
    equipment_id      uuid,
    customer_id       uuid NOT NULL,
    hold_id           uuid,
    order_id          uuid,
    child_booking_id  uuid,
    status            reservation_status NOT NULL,
    starts_at         timestamptz NOT NULL,
    ends_at           timestamptz NOT NULL,
    -- blocked_end already includes the 2-hour studio buffer.
    blocked_start     timestamptz NOT NULL,
    blocked_end       timestamptz NOT NULL,
    -- Active-status workaround required by the approved spike design:
    -- inactive rows produce NULL and therefore cannot conflict.
    active_blocked_range tstzrange GENERATED ALWAYS AS (
        CASE
            WHEN status IN ('HELD', 'CONFIRMED')
                THEN tstzrange(blocked_start, blocked_end, '[)')
            ELSE NULL
        END
    ) STORED,
    created_at        timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT resource_reservations_time_order
        CHECK (starts_at < ends_at AND blocked_start < blocked_end),
    CONSTRAINT resource_reservations_blocked_covers_session
        CHECK (blocked_start <= starts_at AND blocked_end >= ends_at)
);

-- EXCLUDE uses btree_gist for uuid equality plus range overlap.
-- Because HELD and CONFIRMED rows share this table, a hold cannot win against
-- a confirmed booking (and vice versa) on the same studio/time window.
ALTER TABLE resource_reservations
    ADD CONSTRAINT resource_reservations_studio_excl
    EXCLUDE USING gist (studio_id WITH =, active_blocked_range WITH &&)
    WHERE (resource_type = 'STUDIO' AND studio_id IS NOT NULL);

CREATE INDEX resource_reservations_equipment_active_idx
    ON resource_reservations (equipment_id)
    WHERE resource_type = 'EQUIPMENT'
      AND status IN ('HELD', 'CONFIRMED');

CREATE TABLE equipment_pools (
    equipment_id uuid PRIMARY KEY,
    quantity     integer NOT NULL CHECK (quantity > 0)
);

-- ---------------------------------------------------------------------------
-- DB-10: payment allocation source XOR, enforced in the database
-- ---------------------------------------------------------------------------

CREATE TYPE allocation_stage AS ENUM ('DP', 'ABOVE_DP', 'INTERIM');
CREATE TYPE allocation_source_type AS ENUM ('GATEWAY_TRANSACTION', 'STORE_CREDIT_APPLICATION');

CREATE TABLE payment_allocations (
    id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    pool_id                  uuid NOT NULL,
    allocation_stage         allocation_stage NOT NULL,
    child_booking_id         uuid NOT NULL,
    source_type              allocation_source_type NOT NULL,
    gateway_transaction_id   uuid,
    store_credit_application_id uuid,
    principal_amount         bigint NOT NULL CHECK (principal_amount >= 0),
    fee_share                bigint NOT NULL CHECK (fee_share >= 0),
    allocated_at             timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT payment_allocations_source_xor CHECK (
        (source_type = 'GATEWAY_TRANSACTION'
            AND gateway_transaction_id IS NOT NULL
            AND store_credit_application_id IS NULL)
        OR
        (source_type = 'STORE_CREDIT_APPLICATION'
            AND store_credit_application_id IS NOT NULL
            AND gateway_transaction_id IS NULL)
    )
);
