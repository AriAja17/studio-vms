-- A7 (MVP H4): one active PENDING_PAYMENT order per customer + idempotency store.
CREATE UNIQUE INDEX orders_one_pending_payment_per_customer
    ON orders (customer_id)
    WHERE status = 'PENDING_PAYMENT';

CREATE TABLE idempotency_keys (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         uuid NOT NULL,
    endpoint        text NOT NULL,
    key             text NOT NULL,
    request_hash    text NOT NULL,
    response_status integer NOT NULL,
    response_body   jsonb NOT NULL,
    created_at      timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT idempotency_keys_user_endpoint_key_key UNIQUE (user_id, endpoint, key)
);

CREATE INDEX idempotency_keys_created_at_idx ON idempotency_keys(created_at);
