// A1 core DB foundation tests. Local-only, disposable databases.
// Run with: node --test apps/api/test/a1-foundation.test.mjs
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import pg from 'pg';
import { config, startPostgres, stopPostgres } from '../../../scripts/pg-dev.mjs';

const ROOT = resolve(import.meta.dirname, '../../..');
const SCHEMA = resolve(ROOT, 'apps/api/prisma/schema.prisma');
const MIGRATIONS = resolve(ROOT, 'apps/api/prisma/migrations');
const MIGRATION_LOCK = resolve(MIGRATIONS, 'migration_lock.toml');
const PRISMA_CLI = resolve(ROOT, 'apps/api/node_modules/prisma/build/index.js');
const MIGRATIONS_PRE_A4 = [
  '20261204000000_db09_db10_spike',
  '20261205000000_oi26_db09_upgrade',
  '20261205010000_a1_core_foundation',
];
const A1_TABLES = [
  'users', 'roles', 'permissions', 'user_roles', 'role_permissions',
  'studios', 'equipment', 'orders', 'child_bookings',
  'price_snapshots', 'price_snapshot_lines',
];
const FRESH_DB = 'vms_a1_fresh';
const UPGRADE_DB = 'vms_a1_upgrade';

let instance;

const at = (hour) => new Date(Date.UTC(2026, 11, 20, hour)).toISOString();

function urlFor(database) {
  const url = new URL(config().url);
  url.pathname = `/${database}`;
  return url.toString();
}

async function adminClient() {
  const url = new URL(config().url);
  return new pg.Client({
    host: '127.0.0.1',
    port: config().port,
    user: config().user,
    password: decodeURIComponent(url.password),
    database: 'postgres',
  });
}

async function recreateDatabase(database) {
  const admin = await adminClient();
  await admin.connect();
  try {
    await admin.query(
      'SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()',
      [database],
    );
    await admin.query(`DROP DATABASE IF EXISTS "${database}"`);
    await admin.query(`CREATE DATABASE "${database}"`);
  } finally {
    await admin.end();
  }
}

async function dropDatabase(database) {
  const admin = await adminClient();
  await admin.connect();
  try {
    await admin.query(
      'SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()',
      [database],
    );
    await admin.query(`DROP DATABASE IF EXISTS "${database}"`);
  } finally {
    await admin.end();
  }
}

function deploy(schemaPath, databaseUrl) {
  return execFileSync(
    process.execPath,
    [PRISMA_CLI, 'migrate', 'deploy', '--schema', schemaPath],
    { cwd: ROOT, env: { ...process.env, DATABASE_URL: databaseUrl }, encoding: 'utf8' },
  );
}

function makeMigrationDir(names) {
  const dir = mkdtempSync(join(tmpdir(), 'studio-vms-a1-'));
  const dirMigrations = join(dir, 'migrations');
  mkdirSync(dirMigrations, { recursive: true });
  copyFileSync(MIGRATION_LOCK, join(dirMigrations, 'migration_lock.toml'));
  for (const name of names) {
    const target = join(dirMigrations, name);
    mkdirSync(target, { recursive: true });
    copyFileSync(resolve(MIGRATIONS, name, 'migration.sql'), join(target, 'migration.sql'));
  }
  copyFileSync(SCHEMA, join(dir, 'schema.prisma'));
  return dir;
}

before(async () => {
  instance = await startPostgres();
});

after(async () => {
  if (instance) await stopPostgres(instance);
});

test('A1-01 fresh deploy creates the minimum core tables and a usable FK chain', async () => {
  const url = urlFor(FRESH_DB);
  await recreateDatabase(FRESH_DB);
  const dir = makeMigrationDir(MIGRATIONS_PRE_A4);
  try {
    const out = deploy(join(dir, 'schema.prisma'), url);
    assert.match(out, /All migrations have been successfully applied/);
    const pool = new pg.Pool({ connectionString: url, max: 4 });

    const tables = await pool.query(
      `SELECT table_name FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = ANY($1)`,
      [A1_TABLES],
    );
    assert.equal(tables.rowCount, A1_TABLES.length, 'all A1 tables must exist');

    const columns = await pool.query(
      `SELECT table_name, column_name, data_type FROM information_schema.columns
        WHERE (table_name = 'orders' AND column_name = 'dp_deadline_at')
           OR (table_name = 'child_bookings' AND column_name = 'starts_at')
           OR (table_name = 'price_snapshots' AND column_name = 'total_amount')`,
    );
    assert.equal(columns.rowCount, 3);
    assert.ok(columns.rows.some((r) => r.data_type === 'timestamp with time zone'));
    assert.ok(columns.rows.some((r) => r.data_type === 'bigint'));

    const userId = randomUUID();
    const roleId = randomUUID();
    const permissionId = randomUUID();
    const studioId = randomUUID();
    const equipmentId = randomUUID();
    const orderId = randomUUID();
    const bookingId = randomUUID();
    const snapshotId = randomUUID();

    await pool.query(
      `INSERT INTO users (id, full_name, email, account_status) VALUES ($1,'Test User','a1@example.test','ACTIVE')`,
      [userId],
    );
    await pool.query(`INSERT INTO roles (id, code, name) VALUES ($1,'TEST_ROLE','Test Role')`, [roleId]);
    await pool.query(`INSERT INTO permissions (id, code) VALUES ($1,'test:read')`, [permissionId]);
    await pool.query(`INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2)`, [userId, roleId]);
    await pool.query(`INSERT INTO role_permissions (role_id, permission_id) VALUES ($1,$2)`, [roleId, permissionId]);
    await pool.query(
      `INSERT INTO studios (id, name, status, start_granularity_minutes) VALUES ($1,'Studio A','ACTIVE',15)`,
      [studioId],
    );
    await pool.query(
      `INSERT INTO equipment (id, name, total_quantity, status) VALUES ($1,'Camera',2,'ACTIVE')`,
      [equipmentId],
    );
    await pool.query(
      `INSERT INTO orders (id, customer_id, channel, status, currency)
       VALUES ($1,$2,'SELF','PENDING_PAYMENT','IDR')`,
      [orderId, userId],
    );
    await pool.query(
      `INSERT INTO child_bookings
         (id, order_id, studio_id, starts_at, ends_at, status)
       VALUES ($1,$2,$3,$4,$5,'PENDING_PAYMENT')`,
      [bookingId, orderId, studioId, at(10), at(12)],
    );
    await pool.query(
      `INSERT INTO price_snapshots (id, child_booking_id, snapshot_no, currency)
       VALUES ($1,$2,1,'IDR')`,
      [snapshotId, bookingId],
    );
    await pool.query(
      `INSERT INTO price_snapshot_lines (snapshot_id, line_type, line_amount)
       VALUES ($1,'STUDIO',1000)`,
      [snapshotId],
    );
    await pool.query(
      'UPDATE child_bookings SET active_price_snapshot_id = $1 WHERE id = $2',
      [snapshotId, bookingId],
    );

    const stored = await pool.query(
      `SELECT b.active_price_snapshot_id, o.customer_id
         FROM child_bookings b JOIN orders o ON o.id = b.order_id WHERE b.id = $1`,
      [bookingId],
    );
    assert.equal(stored.rows[0].active_price_snapshot_id, snapshotId);
    assert.equal(stored.rows[0].customer_id, userId);

    await assert.rejects(
      pool.query(
        `INSERT INTO studios (id, name, status, start_granularity_minutes)
         VALUES ($1,'Bad','ACTIVE',7)`,
        [randomUUID()],
      ),
      (error) => error.code === '23514',
      'invalid granularity must be rejected',
    );
    await pool.end();
    console.log('A1-01 PASS fresh_deploy tables=11 fk_chain=ok check=23514');
  } finally {
    rmSync(dir, { recursive: true, force: true });
    await dropDatabase(FRESH_DB);
  }
});

test('A1-02 additive deploy upgrades the current migrations without checksum change', async () => {
  const url = urlFor(UPGRADE_DB);
  await recreateDatabase(UPGRADE_DB);
  const legacyDir = makeMigrationDir(MIGRATIONS_PRE_A4.slice(0, 2));
  const fullDir = makeMigrationDir(MIGRATIONS_PRE_A4);
  try {
    const legacyOut = deploy(join(legacyDir, 'schema.prisma'), url);
    assert.match(legacyOut, /All migrations have been successfully applied/);
    const pool = new pg.Pool({ connectionString: url, max: 4 });

    // The "current" baseline already includes the F1 follow-up migration, so
    // legacy rows here use buffered_until/quantity, not blocked_start/end.
    await pool.query(
      `INSERT INTO resource_reservations
         (resource_type, studio_id, customer_id, status, starts_at, ends_at, quantity)
       VALUES ('STUDIO',$1,$2,'CONFIRMED',$3,$4,NULL)`,
      [randomUUID(), randomUUID(), at(10), at(12)],
    );
    const before = await pool.query(
      'SELECT migration_name, checksum FROM _prisma_migrations ORDER BY migration_name',
    );
    assert.equal(before.rowCount, 2, 'only the two prior migrations should be recorded');

    const fullOut = deploy(join(fullDir, 'schema.prisma'), url);
    assert.match(fullOut, /All migrations have been successfully applied/);

    const after = await pool.query(
      'SELECT migration_name, checksum, finished_at FROM _prisma_migrations ORDER BY migration_name',
    );
    assert.equal(after.rowCount, 3, 'the A1 migration must be recorded');
    for (const row of before.rows) {
      const current = after.rows.find((r) => r.migration_name === row.migration_name);
      assert.equal(current.checksum, row.checksum, `${row.migration_name} checksum must not change`);
    }
    const a1 = after.rows.find((r) => r.migration_name === MIGRATIONS_PRE_A4[2]);
    assert.ok(a1.finished_at, 'A1 migration must be applied');

    const tables = await pool.query(
      `SELECT table_name FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = ANY($1)`,
      [A1_TABLES],
    );
    assert.equal(tables.rowCount, A1_TABLES.length);
    const legacy = await pool.query('SELECT count(*)::int AS n FROM resource_reservations');
    assert.equal(legacy.rows[0].n, 1, 'legacy spike row must survive the additive upgrade');
    await pool.end();
    console.log('A1-02 PASS upgrade=applied prior_checksums_stable=true legacy_rows_preserved=true');
  } finally {
    rmSync(legacyDir, { recursive: true, force: true });
    rmSync(fullDir, { recursive: true, force: true });
    await dropDatabase(UPGRADE_DB);
  }
});
