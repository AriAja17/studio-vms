-- A4 (MVP H1) — server-side auth sessions (additive only).
-- Builds on 20261205030000_a3a_audit_minimum. Stores only a SHA-256 hash of
-- the opaque session token; the raw token exists only in the client cookie.
-- No foreign key to users (A1 style is relation-free) and no other columns.
-- TTL and revocation semantics are enforced in the application layer.

CREATE TABLE auth_sessions (
    id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id      uuid NOT NULL,
    session_hash text NOT NULL,
    created_at   timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at   timestamptz(6) NOT NULL,

    CONSTRAINT auth_sessions_session_hash_key UNIQUE (session_hash)
);

CREATE INDEX auth_sessions_user_id_idx ON auth_sessions (user_id);
CREATE INDEX auth_sessions_expires_at_idx ON auth_sessions (expires_at);
