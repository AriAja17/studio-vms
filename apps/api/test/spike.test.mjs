// DB-09 / DB-10 spike tests. Evidence only; no production feature code.
// Run with: npm run test:spike
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import pg from 'pg';
import { config, startPostgres, stopPostgres } from '../../../scripts/pg-dev.mjs';

const ROOT = resolve(import.meta.dirname, '../../..');
const SCHEMA = resolve(ROOT, 'apps/api/prisma/schema.prisma');
const PRISMA_CLI = resolve(ROOT, 'apps/api/node_modules/prisma/build/index.js');

let instance;
let pool;

const at = (hour, minute = 0) => new Date(Date.UTC(2026, 11, 10, hour, minute)).toISOString();
const codeOf = (error) => error?.code ?? String(error);
const isExclusion = (error) => codeOf(error) === '23P01';
const isCheck = (error) => codeOf(error) === '23514';

async function insertReservation(options) {
  const {
    resourceType = 'STUDIO', studioId = null, equipmentId = null,
    customerId = randomUUID(), status = 'CONFIRMED',
    startsAt, endsAt, blockedStart, blockedEnd,
  } = options;
  return pool.query(
    `INSERT INTO resource_reservations
       (resource_type, studio_id, equipment_id, customer_id, status,
        starts_at, ends_at, blocked_start, blocked_end)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
    [resourceType, studioId, equipmentId, customerId, status,
      startsAt, endsAt, blockedStart, blockedEnd],
  );
}

async function reserveEquipment(equipmentId, startsAt, endsAt) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // Ordered row lock (single equipment row here) held until COMMIT.
    const poolRow = await client.query(
      `SELECT quantity FROM equipment_pools
        WHERE equipment_id = $1 ORDER BY equipment_id FOR UPDATE`,
      [equipmentId],
    );
    assert.equal(poolRow.rowCount, 1, 'equipment pool must exist');
    const quantity = poolRow.rows[0].quantity;
    const overlap = await client.query(
      `SELECT count(*)::int AS used FROM resource_reservations
        WHERE equipment_id = $1
          AND status IN ('HELD','CONFIRMED')
          AND tstzrange(starts_at, ends_at, '[)') && tstzrange($2,$3,'[)')`,
      [equipmentId, startsAt, endsAt],
    );
    const used = overlap.rows[0].used;
    if (used >= quantity) {
      await client.query('ROLLBACK');
      return { ok: false, reason: 'NO_CAPACITY', used, quantity };
    }
    await client.query(
      `INSERT INTO resource_reservations
         (resource_type, equipment_id, customer_id, status,
          starts_at, ends_at, blocked_start, blocked_end)
       VALUES ('EQUIPMENT',$1,$2,'HELD',$3,$4,$3,$4)`,
      [equipmentId, randomUUID(), startsAt, endsAt],
    );
    await client.query('COMMIT');
    return { ok: true, used, quantity };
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

before(async () => {
  instance = await startPostgres();
  const { url } = config();
  pool = new pg.Pool({ connectionString: url, max: 24, connectionTimeoutMillis: 15000 });
  const migrateOutput = execFileSync(
    process.execPath,
    [PRISMA_CLI, 'migrate', 'deploy', '--schema', SCHEMA],
    { cwd: ROOT, env: { ...process.env, DATABASE_URL: url }, encoding: 'utf8' },
  );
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

test('DB-09-01 studio exclusion rejects overlap including 2h buffer; adjacent boundary allowed', async () => {
  const studio = randomUUID();
  const first = await insertReservation({
    studioId: studio, startsAt: at(10), endsAt: at(12),
    blockedStart: at(10), blockedEnd: at(14),
  });
  assert.equal(first.rowCount, 1);

  // 13:30 session overlaps the buffered range [10:00,14:00) -> must be rejected.
  await assert.rejects(
    insertReservation({
      studioId: studio, startsAt: at(13, 30), endsAt: at(15, 30),
      blockedStart: at(13, 30), blockedEnd: at(17, 30),
    }),
    (error) => isExclusion(error),
  );

  // Exactly at 14:00 is outside [10:00,14:00) -> must be accepted.
  const adjacent = await insertReservation({
    studioId: studio, startsAt: at(14), endsAt: at(16),
    blockedStart: at(14), blockedEnd: at(18),
  });
  assert.equal(adjacent.rowCount, 1);
  console.log('DB-09-01 PASS exclusion_code=23P01 buffer=2h adjacent_boundary=accepted');
});

test('DB-09-02 hold vs confirmed booking cannot both win across statuses and customers', async () => {
  for (const firstStatus of ['HELD', 'CONFIRMED']) {
    const studio = randomUUID();
    const secondStatus = firstStatus === 'HELD' ? 'CONFIRMED' : 'HELD';
    await insertReservation({
      studioId: studio, status: firstStatus, customerId: randomUUID(),
      startsAt: at(9), endsAt: at(10), blockedStart: at(9), blockedEnd: at(11),
    });
    await assert.rejects(
      insertReservation({
        studioId: studio, status: secondStatus, customerId: randomUUID(),
        startsAt: at(10), endsAt: at(11), blockedStart: at(10), blockedEnd: at(12),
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
        startsAt: at(10), endsAt: at(12), blockedStart: at(10), blockedEnd: at(14),
      }),
      insertReservation({
        studioId: studio, customerId: randomUUID(),
        startsAt: at(11), endsAt: at(13), blockedStart: at(11), blockedEnd: at(15),
      }),
    ]);
    const winners = results.filter((r) => r.status === 'fulfilled').length;
    const losers = results.filter((r) => r.status === 'rejected' && isExclusion(r.reason)).length;
    assert.equal(winners, 1, `round ${round}: exactly one winner`);
    assert.equal(losers, 1, `round ${round}: exactly one exclusion rejection`);
  }
  console.log('DB-09-03 PASS rounds=5 winners_per_round=1 rejection_code=23P01');
});

test('DB-09-04 concurrent equipment reservations never exceed global quantity', async () => {
  for (let round = 0; round < 5; round += 1) {
    const equipmentId = randomUUID();
    await pool.query(
      'INSERT INTO equipment_pools (equipment_id, quantity) VALUES ($1, 2)', [equipmentId],
    );
    const results = await Promise.all(
      Array.from({ length: 4 }, () => reserveEquipment(equipmentId, at(10), at(12))),
    );
    const winners = results.filter((r) => r.ok).length;
    const noCapacity = results.filter((r) => !r.ok && r.reason === 'NO_CAPACITY').length;
    assert.equal(winners, 2, `round ${round}: exactly quantity winners`);
    assert.equal(noCapacity, 2, `round ${round}: two no-capacity outcomes`);
    const stored = await pool.query(
      `SELECT count(*)::int AS used FROM resource_reservations
        WHERE equipment_id = $1 AND status IN ('HELD','CONFIRMED')`, [equipmentId],
    );
    assert.equal(stored.rows[0].used, 2);
  }
  console.log('DB-09-04 PASS rounds=5 quantity=2 winners_per_round=2 oversell=0');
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
