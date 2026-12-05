// DB-09 / DB-10 spike tests. Evidence only; no production feature code.
// Run with: npm run test:spike
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import {
  copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import pg from 'pg';
import { config, startPostgres, stopPostgres } from '../../../scripts/pg-dev.mjs';

const ROOT = resolve(import.meta.dirname, '../../..');
const SCHEMA = resolve(ROOT, 'apps/api/prisma/schema.prisma');
const MIGRATIONS = resolve(ROOT, 'apps/api/prisma/migrations');
const LEGACY_NAME = '20261204000000_db09_db10_spike';
const UPGRADE_NAME = '20261205000000_oi26_db09_upgrade';
const LEGACY_SQL = resolve(MIGRATIONS, LEGACY_NAME, 'migration.sql');
const UPGRADE_SQL = resolve(MIGRATIONS, UPGRADE_NAME, 'migration.sql');
const MIGRATION_LOCK = resolve(MIGRATIONS, 'migration_lock.toml');
const PRISMA_CLI = resolve(ROOT, 'apps/api/node_modules/prisma/build/index.js');
const UPGRADE_DB = 'vms_spike_upgrade';

let instance;
let pool;

const at = (hour, minute = 0) => new Date(Date.UTC(2026, 11, 10, hour, minute)).toISOString();
const codeOf = (error) => error?.code ?? String(error);
const isExclusion = (error) => codeOf(error) === '23P01';
const isCheck = (error) => codeOf(error) === '23514';
const checksumOf = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');
const byUuid = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

async function insertReservation(options) {
  const {
    resourceType = 'STUDIO', studioId = null, equipmentId = null,
    customerId = randomUUID(), status = 'CONFIRMED',
    startsAt, endsAt, quantity = null,
  } = options;
  // blocked range and buffered_until are derived by the reviewed migrations.
  return pool.query(
    `INSERT INTO resource_reservations
       (resource_type, studio_id, equipment_id, customer_id, status,
        starts_at, ends_at, quantity)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
    [resourceType, studioId, equipmentId, customerId, status, startsAt, endsAt, quantity],
  );
}

async function reserveEquipment(equipmentId, quantity, startsAt, endsAt) {
  return reserveEquipmentMany([{ equipmentId, quantity }], startsAt, endsAt);
}

// Locks every equipment row in ascending equipment_id order inside one
// transaction, recomputes SUM(quantity) overlap, then inserts one HELD row
// per requested equipment with its requested quantity. Client order is
// irrelevant, so concurrent callers cannot deadlock and cannot oversell.
async function reserveEquipmentMany(entries, startsAt, endsAt) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const sorted = [...entries].sort((a, b) => byUuid(a.equipmentId, b.equipmentId));
    const ids = sorted.map((entry) => entry.equipmentId);
    const placeholders = ids.map((_, index) => `$${index + 1}`).join(',');
    const poolRows = await client.query(
      `SELECT equipment_id, quantity FROM equipment_pools
        WHERE equipment_id IN (${placeholders})
        ORDER BY equipment_id FOR UPDATE`,
      ids,
    );
    if (poolRows.rowCount !== ids.length) {
      await client.query('ROLLBACK');
      return { ok: false, reason: 'MISSING_POOL' };
    }
    for (const row of poolRows.rows) {
      const requested = sorted.find((entry) => entry.equipmentId === row.equipment_id).quantity;
      const overlap = await client.query(
        `SELECT COALESCE(SUM(quantity), 0)::int AS used FROM resource_reservations
          WHERE equipment_id = $1
            AND status IN ('HELD','CONFIRMED')
            AND tstzrange(starts_at, ends_at, '[)') && tstzrange($2,$3,'[)')`,
        [row.equipment_id, startsAt, endsAt],
      );
      if (Number(overlap.rows[0].used) + requested > row.quantity) {
        await client.query('ROLLBACK');
        return { ok: false, reason: 'NO_CAPACITY' };
      }
    }
    for (const entry of sorted) {
      await client.query(
        `INSERT INTO resource_reservations
           (resource_type, equipment_id, customer_id, status, starts_at, ends_at, quantity)
         VALUES ('EQUIPMENT',$1,$2,'HELD',$3,$4,$5)`,
        [entry.equipmentId, randomUUID(), startsAt, endsAt, entry.quantity],
      );
    }
    await client.query('COMMIT');
    return { ok: true, lockedIds: ids };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function insertAllocation({ sourceType, gatewayId = null, creditId = null, stage = 'DP' }) {
  return pool.query(
    `INSERT INTO payment_allocations
       (pool_id, allocation_stage, child_booking_id, source_type,
        gateway_transaction_id, store_credit_application_id,
        principal_amount, fee_share)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
    [randomUUID(), stage, randomUUID(), sourceType, gatewayId, creditId, 100000, 1250],
  );
}

// --- Upgrade validation helpers: real `prisma migrate deploy` only. --------
function deploy(schemaPath, databaseUrl) {
  return execFileSync(
    process.execPath,
    [PRISMA_CLI, 'migrate', 'deploy', '--schema', schemaPath],
    { cwd: ROOT, env: { ...process.env, DATABASE_URL: databaseUrl }, encoding: 'utf8' },
  );
}

function makeMigrationDir(includeUpgrade) {
  const dir = mkdtempSync(join(tmpdir(), 'studio-vms-upgrade-'));
  const dirMigrations = join(dir, 'migrations');
  mkdirSync(join(dirMigrations, LEGACY_NAME), { recursive: true });
  copyFileSync(MIGRATION_LOCK, join(dirMigrations, 'migration_lock.toml'));
  copyFileSync(LEGACY_SQL, join(dirMigrations, LEGACY_NAME, 'migration.sql'));
  if (includeUpgrade) {
    mkdirSync(join(dirMigrations, UPGRADE_NAME), { recursive: true });
    copyFileSync(UPGRADE_SQL, join(dirMigrations, UPGRADE_NAME, 'migration.sql'));
  }
  copyFileSync(SCHEMA, join(dir, 'schema.prisma'));
  return dir;
}

function upgradeDbUrl() {
  const url = new URL(config().url);
  url.pathname = `/${UPGRADE_DB}`;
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

async function dropUpgradeDatabase() {
  const admin = await adminClient();
  await admin.connect();
  try {
    await admin.query(
      'SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()',
      [UPGRADE_DB],
    );
    await admin.query(`DROP DATABASE IF EXISTS "${UPGRADE_DB}"`);
  } finally {
    await admin.end();
  }
}

before(async () => {
  instance = await startPostgres();
  const { url } = config();
  pool = new pg.Pool({ connectionString: url, max: 24, connectionTimeoutMillis: 15000 });
  const migrateOutput = deploy(SCHEMA, url);
  await pool.query(
    'TRUNCATE resource_reservations, equipment_pools, payment_allocations RESTART IDENTITY CASCADE',
  );
  console.log('MIGRATE_DEPLOY_OUTPUT_START');
  console.log(migrateOutput.trim());
  console.log('MIGRATE_DEPLOY_OUTPUT_END');
  console.log(`DATABASE_URL=${url}`);
});

after(async () => {
  if (pool) await pool.end();
  if (instance) await stopPostgres(instance);
});

test('DB-09-01 studio exclusion rejects overlap including derived 2h buffer; adjacent boundary allowed', async () => {
  const studio = randomUUID();
  const first = await insertReservation({
    studioId: studio, startsAt: at(10), endsAt: at(12),
  });
  assert.equal(first.rowCount, 1);

  // The buffered range is derived, not written: [10:00, 14:00).
  const derived = await pool.query(
    `SELECT active_blocked_range = tstzrange($2::timestamptz, $3::timestamptz, '[)') AS ok
       FROM resource_reservations WHERE id = $1`,
    [first.rows[0].id, at(10), at(14)],
  );
  assert.equal(derived.rows[0].ok, true, '2h buffer must be derived by the migration');

  // 13:30 session overlaps [10:00,14:00) -> must be rejected.
  await assert.rejects(
    insertReservation({
      studioId: studio, startsAt: at(13, 30), endsAt: at(15, 30),
    }),
    (error) => isExclusion(error),
  );

  // Exactly at 14:00 is outside [10:00,14:00) -> must be accepted.
  const adjacent = await insertReservation({
    studioId: studio, startsAt: at(14), endsAt: at(16),
  });
  assert.equal(adjacent.rowCount, 1);
  console.log('DB-09-01 PASS exclusion_code=23P01 buffer=2h derived_range=true adjacent_boundary=accepted');
});

test('DB-09-02 hold vs confirmed booking cannot both win across statuses and customers', async () => {
  for (const firstStatus of ['HELD', 'CONFIRMED']) {
    const studio = randomUUID();
    const secondStatus = firstStatus === 'HELD' ? 'CONFIRMED' : 'HELD';
    await insertReservation({
      studioId: studio, status: firstStatus, customerId: randomUUID(),
      startsAt: at(9), endsAt: at(10),
    });
    await assert.rejects(
      insertReservation({
        studioId: studio, status: secondStatus, customerId: randomUUID(),
        startsAt: at(10), endsAt: at(11),
      }),
      (error) => isExclusion(error),
    );
    const rows = await pool.query(
      `SELECT status FROM resource_reservations WHERE studio_id = $1`, [studio],
    );
    assert.equal(rows.rowCount, 1);
    assert.equal(rows.rows[0].status, firstStatus);
  }
  console.log('DB-09-02 PASS hold_vs_confirmed=exactly_one_winner cross_customer=true');
});

test('DB-09-03 concurrent customers for one studio produce exactly one winner', async () => {
  for (let round = 0; round < 5; round += 1) {
    const studio = randomUUID();
    const results = await Promise.allSettled([
      insertReservation({
        studioId: studio, customerId: randomUUID(),
        startsAt: at(10), endsAt: at(12),
      }),
      insertReservation({
        studioId: studio, customerId: randomUUID(),
        startsAt: at(11), endsAt: at(13),
      }),
    ]);
    const winners = results.filter((r) => r.status === 'fulfilled').length;
    const losers = results.filter((r) => r.status === 'rejected' && isExclusion(r.reason)).length;
    assert.equal(winners, 1, `round ${round}: exactly one winner`);
    assert.equal(losers, 1, `round ${round}: exactly one exclusion rejection`);
  }
  console.log('DB-09-03 PASS rounds=5 winners_per_round=1 rejection_code=23P01');
});

test('DB-09-04 pool quantity 2 accepts a quantity-2 booking and rejects an overlapping quantity-1 booking', async () => {
  const equipmentId = randomUUID();
  await pool.query(
    'INSERT INTO equipment_pools (equipment_id, quantity) VALUES ($1, 2)', [equipmentId],
  );
  const full = await reserveEquipment(equipmentId, 2, at(10), at(12));
  assert.equal(full.ok, true, 'one booking requesting the whole pool must be accepted');
  const more = await reserveEquipment(equipmentId, 1, at(11), at(13));
  assert.equal(more.ok, false);
  assert.equal(more.reason, 'NO_CAPACITY', 'overlapping request must be refused');

  // Concurrent unit requests still stop exactly at the pool boundary.
  for (let round = 0; round < 5; round += 1) {
    const concurrentId = randomUUID();
    await pool.query(
      'INSERT INTO equipment_pools (equipment_id, quantity) VALUES ($1, 2)', [concurrentId],
    );
    const results = await Promise.all(
      Array.from({ length: 4 }, () => reserveEquipment(concurrentId, 1, at(10), at(12))),
    );
    assert.equal(results.filter((r) => r.ok).length, 2, `round ${round}: exactly two winners`);
    assert.equal(
      results.filter((r) => !r.ok && r.reason === 'NO_CAPACITY').length, 2,
      `round ${round}: two no-capacity outcomes`,
    );
    const stored = await pool.query(
      `SELECT COALESCE(SUM(quantity), 0)::int AS used FROM resource_reservations
        WHERE equipment_id = $1 AND status IN ('HELD','CONFIRMED')`, [concurrentId],
    );
    assert.equal(stored.rows[0].used, 2, 'SUM(quantity) must never exceed pool quantity');
  }
  console.log('DB-09-04 PASS quantity_2_accepted overlap_quantity_1_rejected concurrent_oversell=0');
});

test('DB-09-05 inactive reservations do not conflict with an active overlap', async () => {
  for (const status of ['CANCELLED', 'EXPIRED']) {
    const studio = randomUUID();
    const inactive = await insertReservation({
      studioId: studio, status, startsAt: at(10), endsAt: at(12),
    });
    assert.equal(inactive.rowCount, 1);
    const range = await pool.query(
      'SELECT active_blocked_range FROM resource_reservations WHERE id = $1',
      [inactive.rows[0].id],
    );
    assert.equal(range.rows[0].active_blocked_range, null, `${status} must produce NULL range`);
    const active = await insertReservation({
      studioId: studio, status: 'HELD', customerId: randomUUID(),
      startsAt: at(10), endsAt: at(12),
    });
    assert.equal(active.rowCount, 1, `${status} must not block an active reservation`);
  }
  console.log('DB-09-05 PASS inactive_status_no_conflict statuses=CANCELLED,EXPIRED');
});

test('DB-09-06 ordered row lock across two equipment rows avoids deadlock and oversell', async () => {
  for (let round = 0; round < 3; round += 1) {
    const first = randomUUID();
    const second = randomUUID();
    await pool.query(
      'INSERT INTO equipment_pools (equipment_id, quantity) VALUES ($1, 1), ($2, 1)',
      [first, second],
    );
    const results = await Promise.all([
      reserveEquipmentMany([{ equipmentId: first, quantity: 1 }, { equipmentId: second, quantity: 1 }], at(10), at(12)),
      reserveEquipmentMany([{ equipmentId: second, quantity: 1 }, { equipmentId: first, quantity: 1 }], at(10), at(12)),
    ]);
    assert.equal(results.filter((r) => r.ok).length, 1, 'only one caller can hold both pools');
    assert.equal(
      results.filter((r) => !r.ok && r.reason === 'NO_CAPACITY').length,
      1,
      'the other caller must fail with NO_CAPACITY, not a deadlock',
    );
    const stored = await pool.query(
      `SELECT equipment_id, COALESCE(SUM(quantity), 0)::int AS used FROM resource_reservations
        WHERE equipment_id IN ($1, $2) AND status IN ('HELD','CONFIRMED')
        GROUP BY equipment_id`,
      [first, second],
    );
    assert.equal(stored.rowCount, 2);
    for (const row of stored.rows) assert.equal(row.used, 1, 'no equipment oversell');
  }
  console.log('DB-09-06 PASS ordered_row_lock multi_equipment=2 deadlock=0 oversell=0');
});

test('DB-09-07 concurrent quantity requests cannot exceed the pool total', async () => {
  for (let round = 0; round < 5; round += 1) {
    const equipmentId = randomUUID();
    await pool.query(
      'INSERT INTO equipment_pools (equipment_id, quantity) VALUES ($1, 2)', [equipmentId],
    );
    const results = await Promise.all([
      reserveEquipment(equipmentId, 2, at(10), at(12)),
      reserveEquipment(equipmentId, 1, at(10), at(12)),
    ]);
    assert.equal(results.filter((r) => r.ok).length, 1, `round ${round}: exactly one winner`);
    assert.equal(
      results.filter((r) => !r.ok && r.reason === 'NO_CAPACITY').length, 1,
      `round ${round}: loser must be NO_CAPACITY`,
    );
    const stored = await pool.query(
      `SELECT COALESCE(SUM(quantity), 0)::int AS used FROM resource_reservations
        WHERE equipment_id = $1 AND status IN ('HELD','CONFIRMED')`, [equipmentId],
    );
    assert.ok(stored.rows[0].used <= 2, `round ${round}: total reserved <= pool`);
  }
  console.log('DB-09-07 PASS concurrent_quantity_total_never_exceeds_pool rounds=5');
});

test('DB-09-08 zero and negative quantity are rejected by the database', async () => {
  const equipmentId = randomUUID();
  for (const quantity of [0, -1]) {
    await assert.rejects(
      insertReservation({
        resourceType: 'EQUIPMENT', equipmentId,
        startsAt: at(10), endsAt: at(12), quantity,
      }),
      (error) => isCheck(error),
      `quantity ${quantity} must be rejected by CHECK`,
    );
  }
  console.log('DB-09-08 PASS quantity_zero_rejected quantity_negative_rejected code=23514');
});

test('DB-MIG-01 real fresh and upgrade deploy preserve legacy checksum and apply follow-up', async () => {
  const upgradeUrl = upgradeDbUrl();
  await dropUpgradeDatabase();
  const legacyDir = makeMigrationDir(false);
  const fullDir = makeMigrationDir(true);
  try {
    // Stage 1: the legacy migration is applied by a real `migrate deploy`.
    const legacyOut = deploy(join(legacyDir, 'schema.prisma'), upgradeUrl);
    assert.match(legacyOut, /All migrations have been successfully applied/);

    const upgradePool = new pg.Pool({ connectionString: upgradeUrl, max: 4 });
    const studioId = randomUUID();
    const equipmentId = randomUUID();
    await upgradePool.query(
      'INSERT INTO equipment_pools (equipment_id, quantity) VALUES ($1, 1)', [equipmentId],
    );
    await upgradePool.query(
      `INSERT INTO resource_reservations
         (resource_type, studio_id, customer_id, status, starts_at, ends_at, blocked_start, blocked_end)
       VALUES ('STUDIO',$1,$2,'CONFIRMED',$3,$4,$3,$5)`,
      [studioId, randomUUID(), at(10), at(12), at(14)],
    );
    await upgradePool.query(
      `INSERT INTO resource_reservations
         (resource_type, equipment_id, customer_id, status, starts_at, ends_at, blocked_start, blocked_end)
       VALUES ('EQUIPMENT',$1,$2,'HELD',$3,$4,$3,$4)`,
      [equipmentId, randomUUID(), at(10), at(12)],
    );
    await upgradePool.query(
      `INSERT INTO resource_reservations
         (resource_type, studio_id, customer_id, status, starts_at, ends_at, blocked_start, blocked_end)
       VALUES ('STUDIO',$1,$2,'CANCELLED',$3,$4,$3,$5)`,
      [randomUUID(), randomUUID(), at(10), at(12), at(14)],
    );

    const before = await upgradePool.query(
      'SELECT migration_name, checksum, finished_at FROM _prisma_migrations WHERE migration_name = $1',
      [LEGACY_NAME],
    );
    assert.equal(before.rowCount, 1, 'legacy migration must be recorded by Prisma itself');
    assert.ok(before.rows[0].finished_at, 'legacy migration must be applied');

    // Stage 2: full migration set, again by a real `migrate deploy`.
    const fullOut = deploy(join(fullDir, 'schema.prisma'), upgradeUrl);
    assert.match(fullOut, /All migrations have been successfully applied/);

    const applied = await upgradePool.query(
      `SELECT migration_name, checksum, finished_at, rolled_back_at
         FROM _prisma_migrations ORDER BY migration_name`,
    );
    assert.equal(applied.rowCount, 2, 'exactly two migrations must be recorded');
    const legacyAfter = applied.rows.find((r) => r.migration_name === LEGACY_NAME);
    const upgradeAfter = applied.rows.find((r) => r.migration_name === UPGRADE_NAME);
    assert.equal(legacyAfter.checksum, before.rows[0].checksum, 'legacy checksum must not change');
    assert.equal(legacyAfter.checksum, checksumOf(LEGACY_SQL), 'legacy checksum must match canonical file');
    assert.ok(upgradeAfter.finished_at && !upgradeAfter.rolled_back_at, 'follow-up must be applied');

    const rows = await upgradePool.query(
      `SELECT resource_type, status, buffered_until, quantity FROM resource_reservations`,
    );
    assert.equal(rows.rowCount, 3, 'legacy rows must be preserved');
    const studio = rows.rows.find((r) => r.status === 'CONFIRMED');
    assert.equal(studio.quantity, null, 'STUDIO must stay quantity-free');
    assert.equal(new Date(studio.buffered_until).toISOString(), at(14), 'STUDIO 2h buffer backfilled');
    const equipment = rows.rows.find((r) => r.resource_type === 'EQUIPMENT');
    assert.equal(equipment.quantity, 1, 'legacy EQUIPMENT row backfilled to one unit');
    assert.equal(new Date(equipment.buffered_until).toISOString(), at(12));

    const constraints = await upgradePool.query(
      `SELECT conname FROM pg_constraint
        WHERE conrelid = 'resource_reservations'::regclass
          AND conname IN ('resource_reservations_studio_excl',
                          'resource_reservations_resource_identity',
                          'resource_reservations_time_order')`,
    );
    assert.equal(constraints.rowCount, 3, 'exclusion and new CHECKs must be active');
    await upgradePool.end();
    console.log('DB-MIG-01 PASS fresh=deployed upgrade=deployed legacy_checksum_stable=true follow_up_applied=true data_preserved=true');
  } finally {
    rmSync(legacyDir, { recursive: true, force: true });
    rmSync(fullDir, { recursive: true, force: true });
    await dropUpgradeDatabase();
  }
});

test('DB-10-01 valid gateway-only allocation is accepted', async () => {
  const result = await insertAllocation({ sourceType: 'GATEWAY_TRANSACTION', gatewayId: randomUUID() });
  assert.equal(result.rowCount, 1);
  console.log('DB-10-01 PASS gateway_only=accepted');
});

test('DB-10-02 allocation without any source is rejected by CHECK', async () => {
  await assert.rejects(
    insertAllocation({ sourceType: 'GATEWAY_TRANSACTION' }),
    (error) => isCheck(error),
  );
  console.log('DB-10-02 PASS no_source=rejected code=23514');
});

test('DB-10-03 allocation with both sources is rejected by CHECK', async () => {
  await assert.rejects(
    insertAllocation({
      sourceType: 'GATEWAY_TRANSACTION', gatewayId: randomUUID(), creditId: randomUUID(),
    }),
    (error) => isCheck(error),
  );
  await assert.rejects(
    insertAllocation({
      sourceType: 'STORE_CREDIT_APPLICATION', gatewayId: randomUUID(), creditId: randomUUID(),
    }),
    (error) => isCheck(error),
  );
  console.log('DB-10-03 PASS both_sources=rejected code=23514');
});

test('DB-10-04 valid store-credit and mismatched source scenarios', async () => {
  const valid = await insertAllocation({
    sourceType: 'STORE_CREDIT_APPLICATION', creditId: randomUUID(), stage: 'INTERIM',
  });
  assert.equal(valid.rowCount, 1);
  await assert.rejects(
    insertAllocation({ sourceType: 'GATEWAY_TRANSACTION', creditId: randomUUID() }),
    (error) => isCheck(error),
  );
  await assert.rejects(
    insertAllocation({ sourceType: 'STORE_CREDIT_APPLICATION', gatewayId: randomUUID() }),
    (error) => isCheck(error),
  );
  console.log('DB-10-04 PASS store_credit_only=accepted mismatched_source=rejected code=23514');
});
