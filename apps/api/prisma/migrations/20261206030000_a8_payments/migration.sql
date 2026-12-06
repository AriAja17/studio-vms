-- A8 (MVP H5): DP payment attempts + webhook event dedupe. No FK (A1 style).
CREATE TABLE payment_attempts (
    id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id     uuid NOT NULL,
    provider     text NOT NULL,
    provider_ref text NOT NULL UNIQUE,
    amount       bigint NOT NULL CHECK (amount >= 0),
    status       text NOT NULL,
    checkout_url text NOT NULL,
    created_at   timestamptz NOT NULL DEFAULT now(),
    paid_at      timestamptz,
    expires_at   timestamptz NOT NULL
);

CREATE INDEX payment_attempts_order_id_idx ON payment_attempts (order_id);

CREATE TABLE payment_events (
    id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    provider     text NOT NULL,
    event_id     text NOT NULL,
    payload_hash text NOT NULL,
    received_at  timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT payment_events_provider_event_key UNIQUE (provider, event_id)
);
