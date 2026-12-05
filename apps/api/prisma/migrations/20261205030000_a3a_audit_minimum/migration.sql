-- A3a audit minimum (additive).
-- Append-only audit events for Fase A. No hash-chain: chain fields are
-- nullable placeholders reserved for Fase D and are never populated here.
-- No new database role and no connection credential change in this migration.

CREATE TABLE audit_log_entries (
    id                          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    occurred_at                 timestamptz(6) NOT NULL DEFAULT now(),
    actor_type                  text NOT NULL,
    actor_id                    text,
    action                      text NOT NULL,
    target_type                 text NOT NULL,
    target_id                   text,
    before_after_summary_redacted text NOT NULL,
    correlation_id              text NOT NULL CHECK (correlation_id <> ''),
    chain_prev_hash             text,
    chain_hash                  text
);

-- Lookup index from DDD §7 candidate indexes.
CREATE INDEX audit_log_entries_lookup_idx
    ON audit_log_entries (occurred_at, actor_id, target_type, target_id);

-- Append-only enforcement. A reject trigger works with the current development
-- connection (its bootstrap role is a superuser, so GRANT/REVOKE alone would
-- not restrict it). Stable SQLSTATE 42501 + message AUDIT_IMMUTABLE are asserted
-- by the isolated test harness. Restricted application-role grants remain
-- future defense-in-depth work.
CREATE OR REPLACE FUNCTION audit_log_entries_reject_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION USING
        ERRCODE = '42501',
        MESSAGE = 'AUDIT_IMMUTABLE: audit_log_entries is append-only';
END $$;

CREATE TRIGGER audit_log_entries_no_update_delete
    BEFORE UPDATE OR DELETE ON audit_log_entries
    FOR EACH ROW EXECUTE FUNCTION audit_log_entries_reject_mutation();
