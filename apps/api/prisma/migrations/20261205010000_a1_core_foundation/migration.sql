-- A1 — core DB foundation (additive only).
-- Builds on 20261204000000_db09_db10_spike and 20261205000000_oi26_db09_upgrade.
-- Evidence scaffold only: no authentication, RBAC enforcement, CRUD endpoint,
-- availability, pricing, order submission, or payment implementation.
-- Field set is the minimum supported by VMS_Database_Design_Document_v0_2
-- (Candidate). Open Items and business defaults are NOT decided here.
-- Timestamps are timestamptz with UTC instants (temporary storage convention;
-- Asia/Jakarta conversion remains a presentation assumption, OI-09 open).

CREATE TYPE fase_a_booking_status AS ENUM ('PENDING_PAYMENT', 'CONFIRMED', 'CANCELLED', 'EXPIRED');
CREATE TYPE price_snapshot_line_type AS ENUM ('STUDIO', 'EQUIPMENT', 'TAX', 'SERVICE_FEE', 'OTHER');

-- ---------------------------------------------------------------------------
-- Identity and RBAC structure (no grants, no enforcement logic).
-- ---------------------------------------------------------------------------
CREATE TABLE users (
    id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name         text NOT NULL,
    email             text NOT NULL UNIQUE,
    phone             text,
    password_hash     text,
    account_status    text NOT NULL,
    email_verified_at timestamptz,
    locale            text,
    created_at        timestamptz NOT NULL DEFAULT now(),
    updated_at        timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE roles (
    id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    code             text NOT NULL UNIQUE,
    name             text NOT NULL,
    is_builtin       boolean NOT NULL DEFAULT false,
    is_archived      boolean NOT NULL DEFAULT false,
    active_version_id uuid,
    created_at       timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE permissions (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    code        text NOT NULL UNIQUE,
    description text,
    is_critical boolean NOT NULL DEFAULT false,
    resource    text,
    action      text
);

CREATE TABLE user_roles (
    user_id     uuid NOT NULL REFERENCES users(id),
    role_id     uuid NOT NULL REFERENCES roles(id),
    assigned_at timestamptz NOT NULL DEFAULT now(),
    revoked_at  timestamptz,
    PRIMARY KEY (user_id, role_id)
);

CREATE TABLE role_permissions (
    role_id       uuid NOT NULL REFERENCES roles(id),
    permission_id uuid NOT NULL REFERENCES permissions(id),
    granted_at    timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (role_id, permission_id)
);

-- ---------------------------------------------------------------------------
-- Studio and equipment master data (no CRUD endpoints, no blocks/hours yet).
-- ---------------------------------------------------------------------------
CREATE TABLE studios (
    id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name                     text NOT NULL,
    description              text,
    hourly_rate              bigint,
    status                   text NOT NULL,
    start_granularity_minutes integer NOT NULL CHECK (start_granularity_minutes IN (1, 15, 30, 60)),
    created_at               timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE equipment (
    id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name              text NOT NULL,
    total_quantity    integer NOT NULL CHECK (total_quantity > 0),
    rental_price_method text,
    rate              bigint,
    status            text NOT NULL,
    created_at        timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- Order / Child Booking skeleton (no submission flow, no holds, no payment).
-- ---------------------------------------------------------------------------
CREATE TABLE orders (
    id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id            uuid NOT NULL REFERENCES users(id),
    created_by             uuid REFERENCES users(id),
    channel                text NOT NULL,
    status                 fase_a_booking_status NOT NULL,
    submitted_at           timestamptz,
    dp_deadline_at         timestamptz,
    grace_expires_at       timestamptz,
    settlement_deadline_at timestamptz,
    currency               text NOT NULL,
    created_at             timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE child_bookings (
    id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id                uuid NOT NULL REFERENCES orders(id),
    studio_id               uuid NOT NULL REFERENCES studios(id),
    starts_at               timestamptz NOT NULL,
    ends_at                 timestamptz NOT NULL,
    duration_hours          numeric(6,2),
    status                  fase_a_booking_status NOT NULL,
    reschedule_count        integer NOT NULL DEFAULT 0,
    confirmed_at            timestamptz,
    active_price_snapshot_id uuid,
    created_at              timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT child_bookings_time_order CHECK (starts_at < ends_at)
);

-- ---------------------------------------------------------------------------
-- Immutable commercial snapshot skeleton (no pricing policy, no tax rules).
-- ---------------------------------------------------------------------------
CREATE TABLE price_snapshots (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    child_booking_id    uuid NOT NULL REFERENCES child_bookings(id),
    snapshot_no         integer NOT NULL,
    studio_subtotal     bigint NOT NULL DEFAULT 0 CHECK (studio_subtotal >= 0),
    equipment_subtotal  bigint NOT NULL DEFAULT 0 CHECK (equipment_subtotal >= 0),
    tax_amount          bigint NOT NULL DEFAULT 0 CHECK (tax_amount >= 0),
    service_fee_amount  bigint NOT NULL DEFAULT 0 CHECK (service_fee_amount >= 0),
    gateway_fee_amount  bigint NOT NULL DEFAULT 0 CHECK (gateway_fee_amount >= 0),
    total_amount        bigint NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
    currency            text NOT NULL,
    created_at          timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE price_snapshot_lines (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    snapshot_id uuid NOT NULL REFERENCES price_snapshots(id),
    line_type   price_snapshot_line_type NOT NULL,
    source_id   uuid,
    description text,
    quantity    integer NOT NULL DEFAULT 1 CHECK (quantity > 0),
    unit_price  bigint NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
    line_amount bigint NOT NULL DEFAULT 0 CHECK (line_amount >= 0)
);

ALTER TABLE child_bookings
    ADD CONSTRAINT child_bookings_active_price_snapshot_fk
    FOREIGN KEY (active_price_snapshot_id) REFERENCES price_snapshots(id);
