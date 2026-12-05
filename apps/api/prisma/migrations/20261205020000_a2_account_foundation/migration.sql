-- A2a — account foundation (additive only).
-- Builds on the DB-09, F1/F4 and A1 migrations. No HTTP surface, sessions,
-- email adapter, invitations, OTP or account lifecycle status changes here.
-- Token expiry: 24 hours, one-time, hash-only storage (OI-35 / 1.272).

CREATE TYPE one_time_token_type AS ENUM ('VERIFY_EMAIL', 'SET_PASSWORD', 'RESET_PASSWORD');

CREATE TABLE one_time_tokens (
    id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    type       one_time_token_type NOT NULL,
    token_hash text NOT NULL UNIQUE,
    user_id    uuid REFERENCES users(id),
    expires_at timestamptz NOT NULL,
    used_at    timestamptz,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX one_time_tokens_user_id_idx ON one_time_tokens (user_id);
