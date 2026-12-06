// A6 (MVP H3): availability + price quote HTTP tests.
// Run after `npm run build`: node --test apps/api/test/a6-availability-pricing.test.mjs
// Nest test module; real AvailabilityService + PricingService; fake Prisma (no DB).
// Deterministic clock via injectable CLOCK token.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { NestFactory } = require('@nestjs/core');
const { Module } = require('@nestjs/common');
const { AvailabilityController } = require('../dist/availability/availability.controller.js');
const { AvailabilityService, CLOCK } = require('../dist/availability/availability.service.js');
const { PricingController } = require('../dist/pricing/pricing.controller.js');
const { PricingService, computeQuote } = require('../dist/pricing/pricing.service.js');
const { HttpErrorFilter } = require('../dist/common/http-error.filter.js');
const { PRISMA_CLIENT } = require('../dist/common/prisma-client.token.js');

const STUDIO_ID = '11111111-1111-1111-1111-111111111111';
const STUDIO2_ID = '33333333-3333-3333-3333-333333333333';
const UNKNOWN_ID = '99999999-9999-9999-9999-999999999999';
const EQUIP_ID = '22222222-2222-2222-2222-222222222222';
const EQUIP2_ID = '44444444-4444-4444-4444-444444444444';

// Asia/Jakarta = UTC+7, no DST. Monday 2026-12-07 local 09:00 => UTC 02:00.
const START = '2026-12-07T02:00:00.000Z'; // local Mon 09:00
const NOW_DEFAULT = new Date('2026-12-06T12:00:00.000Z').getTime(); // Sun local 19:00

const MONDAY = 1;

function opensAt(h, m = 0) { return new Date(Date.UTC(1970, 0, 1, h, m, 0, 0)); }

function makeStudio(overrides = {}) {
  return {
    id: STUDIO_ID,
    name: 'Studio Melodi',
    description: null,
    hourlyRate: 150000n,
    status: 'ACTIVE',
    facilities: null,
    startGranularityMinutes: 15,
    operatingHours: [{ dayOfWeek: MONDAY, opensAt: opensAt(9), closesAt: opensAt(22) }],
    ...overrides,
  };
}

function makeEquipment(overrides = {}) {
  return { id: EQUIP_ID, name: 'Microphone Shure SM58', totalQuantity: 4, rentalPriceMethod: null, rate: 25000n, status: 'ACTIVE', ...overrides };
}

class FakePrisma {
  constructor() {
    this.studios = new Map();
    this.equipmentRows = new Map();
    this.reservations = [];
    const self = this;
    this.studio = {
      findUnique: async ({ where }) => self.studios.get(where.id) ?? null,
      findUniqueOrThrow: async ({ where }) => {
        const s = self.studios.get(where.id);
        if (!s) throw new Error('not found');
        return s;
      },
    };
    this.equipment = {
      findMany: async ({ where }) => {
        const ids = where?.id?.in ?? [];
        return [...self.equipmentRows.values()].filter((e) => ids.includes(e.id));
      },
    };
    // deliberately NOT applying `where`; service must filter precisely in JS
    this.resourceReservation = { findMany: async () => self.reservations };
  }
}

let app;
let baseUrl;
let fakePrisma;
let nowMs = NOW_DEFAULT;

before(async () => {
  fakePrisma = new FakePrisma();
  fakePrisma.studios.set(STUDIO_ID, makeStudio());
  fakePrisma.studios.set(STUDIO2_ID, makeStudio({ id: STUDIO2_ID, name: 'Studio Senja', hourlyRate: 10000n }));
  fakePrisma.equipmentRows.set(EQUIP_ID, makeEquipment());
  fakePrisma.equipmentRows.set(EQUIP2_ID, makeEquipment({ id: EQUIP2_ID, name: 'Keyboard', totalQuantity: 1, rate: 50000n }));

  class TestAppModule {}
  Module({
    controllers: [AvailabilityController, PricingController],
    providers: [
      { provide: PRISMA_CLIENT, useValue: fakePrisma },
      { provide: CLOCK, useValue: () => new Date(nowMs) },
      { provide: AvailabilityService, useFactory: (p, c) => new AvailabilityService(p, c), inject: [PRISMA_CLIENT, CLOCK] },
      { provide: PricingService, useFactory: (p, a) => new PricingService(p, a), inject: [PRISMA_CLIENT, AvailabilityService] },
    ],
  })(TestAppModule);

  app = await NestFactory.create(TestAppModule, { logger: false });
  app.useGlobalFilters(new HttpErrorFilter());
  await app.listen(0, '127.0.0.1');
  baseUrl = await app.getUrl();
});

after(async () => {
  if (app) await app.close();
});

function reset() {
  nowMs = NOW_DEFAULT;
  fakePrisma.reservations = [];
  delete process.env.AVAILABILITY_NOW;
}

async function request(path, { method = 'GET', body } = {}) {
  const headers = {};
  if (body !== undefined) headers['content-type'] = 'application/json';
  const res = await fetch(`${baseUrl}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { json = null; }
  return { res, text, json };
}

function availabilityPath(studioId, query) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (Array.isArray(v)) v.forEach((x) => params.append(k, x));
    else params.append(k, v);
  }
  return `/studios/${studioId}/availability?${params.toString()}`;
}

const BASE_QUERY = { startsAt: START, durationHours: '1' };

function studioReservation(overrides = {}) {
  return {
    id: `r-${Math.random()}`,
    resourceType: 'STUDIO',
    studioId: STUDIO_ID,
    equipmentId: null,
    customerId: '99999999-9999-9999-9999-999999999999',
    status: 'CONFIRMED',
    startsAt: new Date('2026-12-07T02:30:00.000Z'),
    endsAt: new Date('2026-12-07T03:30:00.000Z'),
    quantity: null,
    ...overrides,
  };
}

function equipmentReservation(overrides = {}) {
  return {
    id: `r-${Math.random()}`,
    resourceType: 'EQUIPMENT',
    studioId: null,
    equipmentId: EQUIP_ID,
    customerId: '99999999-9999-9999-9999-999999999999',
    status: 'CONFIRMED',
    startsAt: new Date('2026-12-07T02:30:00.000Z'),
    endsAt: new Date('2026-12-07T03:00:00.000Z'),
    quantity: 3,
    ...overrides,
  };
}

// --- Availability -----------------------------------------------------------

test('A6-01 available: inside hours, free, no equipment -> available true', async () => {
  reset();
  const { res, json } = await request(availabilityPath(STUDIO_ID, BASE_QUERY));
  assert.equal(res.status, 200);
  assert.equal(json.available, true);
  assert.deepEqual(json.reasons, []);
  assert.equal(json.studioId, STUDIO_ID);
  assert.equal(json.startsAt, START);
  assert.equal(json.endsAt, '2026-12-07T03:00:00.000Z');
  assert.deepEqual(json.equipment, []);
  console.log('A6-01 PASS available_true=true');
});

test('A6-02 STUDIO_CONFLICT: existing HELD reservation overlapping', async () => {
  reset();
  fakePrisma.reservations = [studioReservation({ status: 'HELD' })];
  const { res, json } = await request(availabilityPath(STUDIO_ID, BASE_QUERY));
  assert.equal(res.status, 200);
  assert.equal(json.available, false);
  assert.ok(json.reasons.includes('STUDIO_CONFLICT'), JSON.stringify(json.reasons));
  console.log('A6-02 PASS studio_conflict_held=true');
});

test('A6-03 buffer 2h: CONFIRMED ends 1h before start -> conflict; ends 2h before -> available', async () => {
  reset();
  // requested start 02:00Z. existing CONFIRMED ends 1h before => 01:00Z
  fakePrisma.reservations = [studioReservation({ startsAt: new Date('2026-12-07T00:30:00.000Z'), endsAt: new Date('2026-12-07T01:00:00.000Z') })];
  const conflict = await request(availabilityPath(STUDIO_ID, BASE_QUERY));
  assert.equal(conflict.json.available, false, 'ends 1h before still conflicts (2h buffer)');
  assert.ok(conflict.json.reasons.includes('STUDIO_CONFLICT'));

  // existing CONFIRMED ends 2h before start => 00:00Z; blocked end 02:00Z not > 02:00Z
  fakePrisma.reservations = [studioReservation({ startsAt: new Date('2026-12-06T23:30:00.000Z'), endsAt: new Date('2026-12-07T00:00:00.000Z') })];
  const ok = await request(availabilityPath(STUDIO_ID, BASE_QUERY));
  assert.equal(ok.json.available, true, 'ends 2h before is available');
  assert.deepEqual(ok.json.reasons, []);
  console.log('A6-03 PASS buffer_2h=true');
});

test('A6-04 OUTSIDE_OPERATING_HOURS: before open; after close; session crossing close', async () => {
  reset();
  // before open: local Mon 08:00 => UTC 01:00
  const beforeOpen = await request(availabilityPath(STUDIO_ID, { startsAt: '2026-12-07T01:00:00.000Z', durationHours: '1' }));
  assert.ok(beforeOpen.json.reasons.includes('OUTSIDE_OPERATING_HOURS'), 'before open');

  // after close: local Mon 23:00 => UTC 16:00
  const afterClose = await request(availabilityPath(STUDIO_ID, { startsAt: '2026-12-07T16:00:00.000Z', durationHours: '1' }));
  assert.ok(afterClose.json.reasons.includes('OUTSIDE_OPERATING_HOURS'), 'after close');

  // session crossing close: local Mon 21:30 +1h => end 22:30 local
  const crossing = await request(availabilityPath(STUDIO_ID, { startsAt: '2026-12-07T14:30:00.000Z', durationHours: '1' }));
  assert.ok(crossing.json.reasons.includes('OUTSIDE_OPERATING_HOURS'), 'crossing close');

  // end exactly at close is OK: local 21:00 +1h => 22:00
  const endAtClose = await request(availabilityPath(STUDIO_ID, { startsAt: '2026-12-07T14:00:00.000Z', durationHours: '1' }));
  assert.equal(endAtClose.json.reasons.includes('OUTSIDE_OPERATING_HOURS'), false, 'end == closesAt ok');
  console.log('A6-04 PASS outside_operating_hours=true');
});

test('A6-05 no operating-hours row for that weekday -> OUTSIDE_OPERATING_HOURS', async () => {
  reset();
  // Tuesday 2026-12-08 local 09:00 => UTC 02:00; studio only has Monday hours
  const { json } = await request(availabilityPath(STUDIO_ID, { startsAt: '2026-12-08T02:00:00.000Z', durationHours: '1' }));
  assert.ok(json.reasons.includes('OUTSIDE_OPERATING_HOURS'), JSON.stringify(json.reasons));
  console.log('A6-05 PASS no_hours_row=true');
});

test('A6-06 START_TOO_SOON and INVALID_START_GRANULARITY', async () => {
  reset();
  // START_TOO_SOON: now Mon 00:30Z (local 07:30); start local Mon 09:00 UTC02:00 => < now+2h
  nowMs = new Date('2026-12-07T00:30:00.000Z').getTime();
  const tooSoon = await request(availabilityPath(STUDIO_ID, BASE_QUERY));
  assert.ok(tooSoon.json.reasons.includes('START_TOO_SOON'), JSON.stringify(tooSoon.json.reasons));
  assert.equal(tooSoon.json.reasons.includes('INVALID_START_GRANULARITY'), false, 'minute 0 aligned');
  nowMs = NOW_DEFAULT;

  // INVALID_START_GRANULARITY: local Mon 09:07 => minute 7 not multiple of 15
  const misaligned = await request(availabilityPath(STUDIO_ID, { startsAt: '2026-12-07T02:07:00.000Z', durationHours: '1' }));
  assert.ok(misaligned.json.reasons.includes('INVALID_START_GRANULARITY'), JSON.stringify(misaligned.json.reasons));
  assert.equal(misaligned.json.reasons.includes('START_TOO_SOON'), false, 'not too soon');

  // F2: non-zero seconds/milliseconds off a granularity boundary -> INVALID_START_GRANULARITY
  const withSeconds = await request(availabilityPath(STUDIO_ID, { startsAt: '2026-12-07T02:00:30.000Z', durationHours: '1' }));
  assert.ok(withSeconds.json.reasons.includes('INVALID_START_GRANULARITY'), `non-zero seconds rejected: ${JSON.stringify(withSeconds.json.reasons)}`);
  const withMillis = await request(availabilityPath(STUDIO_ID, { startsAt: '2026-12-07T02:00:00.500Z', durationHours: '1' }));
  assert.ok(withMillis.json.reasons.includes('INVALID_START_GRANULARITY'), `non-zero milliseconds rejected: ${JSON.stringify(withMillis.json.reasons)}`);
  // on-boundary with zero seconds/ms stays valid
  const boundary = await request(availabilityPath(STUDIO_ID, { startsAt: '2026-12-07T02:00:00.000Z', durationHours: '1' }));
  assert.equal(boundary.json.reasons.includes('INVALID_START_GRANULARITY'), false, 'zero seconds on boundary ok');

  // exactly now+2h is not too soon
  nowMs = new Date('2026-12-07T00:00:00.000Z').getTime(); // local Mon 07:00
  const exactly = await request(availabilityPath(STUDIO_ID, BASE_QUERY)); // start UTC02:00 == now+2h
  assert.equal(exactly.json.reasons.includes('START_TOO_SOON'), false, 'start == now+2h ok');
  console.log('A6-06 PASS start_too_soon=true granularity=true');
});

test('A6-07 equipment: totalQuantity 4, 3 overlapping -> request 2 EQUIPMENT_UNAVAILABLE; request 1 available', async () => {
  reset();
  fakePrisma.reservations = [equipmentReservation({ quantity: 3 })];
  const query = { ...BASE_QUERY, equipment: [`${EQUIP_ID}:2`] };
  const denied = await request(availabilityPath(STUDIO_ID, query));
  assert.ok(denied.json.reasons.includes('EQUIPMENT_UNAVAILABLE'), JSON.stringify(denied.json.reasons));
  assert.equal(denied.json.equipment.length, 1);
  assert.equal(denied.json.equipment[0].equipmentId, EQUIP_ID);
  assert.equal(denied.json.equipment[0].requested, 2);
  assert.equal(denied.json.available, false);

  // requested=2, used=3, total=4 -> available = max(0, 4-3-2) = 0; EQUIPMENT_UNAVAILABLE
  assert.equal(denied.json.equipment[0].available, 0);

  const allowed = await request(availabilityPath(STUDIO_ID, { ...BASE_QUERY, equipment: [`${EQUIP_ID}:1`] }));
  assert.equal(allowed.json.available, true, JSON.stringify(allowed.json.reasons));
  assert.equal(allowed.json.equipment[0].requested, 1);
  assert.equal(allowed.json.equipment[0].available, 0); // 4 - 3 used - 1 requested = 0
  console.log('A6-07 PASS equipment_unavailable=true available_min0=true (available = totalQuantity - used - requested, min 0)');
});

test('A6-08 equipment reservation that does not overlap -> ignored', async () => {
  reset();
  // starts at requested end (03:00Z) -> [start,end) half-open, no overlap
  fakePrisma.reservations = [equipmentReservation({ startsAt: new Date('2026-12-07T03:00:00.000Z'), endsAt: new Date('2026-12-07T04:00:00.000Z'), quantity: 4 })];
  const { json } = await request(availabilityPath(STUDIO_ID, { ...BASE_QUERY, equipment: [`${EQUIP_ID}:1`] }));
  assert.equal(json.available, true, JSON.stringify(json.reasons));
  assert.equal(json.equipment[0].available, 3); // non-overlapping reservation ignored
  console.log('A6-08 PASS non_overlapping_equipment_ignored=true');
});

test('A6-09 CANCELLED / EXPIRED reservations -> ignored', async () => {
  reset();
  fakePrisma.reservations = [
    studioReservation({ status: 'CANCELLED' }),
    studioReservation({ status: 'EXPIRED' }),
    equipmentReservation({ status: 'CANCELLED', quantity: 4 }),
    equipmentReservation({ status: 'EXPIRED', quantity: 4 }),
  ];
  const { json } = await request(availabilityPath(STUDIO_ID, { ...BASE_QUERY, equipment: [`${EQUIP_ID}:4`] }));
  assert.equal(json.available, true, JSON.stringify(json.reasons));
  assert.deepEqual(json.reasons, []);
  console.log('A6-09 PASS cancelled_expired_ignored=true');
});

test('A6-10 invalid query -> 400 INVALID_REQUEST', async () => {
  reset();
  const cases = [
    { startsAt: 'not-a-date', durationHours: '1' }, // bad ISO
    { startsAt: '2026-12-07', durationHours: '1' }, // date-only
    { startsAt: '2026-12-07T02:00:00', durationHours: '1' }, // no offset/Z
    { startsAt: '2026-13-07T02:00:00.000Z', durationHours: '1' }, // bad month
    { startsAt: START, durationHours: '0' }, // duration 0
    { startsAt: START, durationHours: '1.5' }, // duration 1.5
    { startsAt: START, durationHours: '25' }, // duration too big
    { startsAt: START, durationHours: 'abc' },
    { startsAt: START }, // missing durationHours
    { durationHours: '1' }, // missing startsAt
    { startsAt: START, durationHours: '1', equipment: ['not-a-uuid:1'] }, // bad uuid
    { startsAt: START, durationHours: '1', equipment: [`${EQUIP_ID}:0`] }, // quantity 0
    { startsAt: START, durationHours: '1', equipment: [`${EQUIP_ID}:1.5`] }, // quantity 1.5
    { startsAt: START, durationHours: '1', equipment: [`${EQUIP_ID}`] }, // missing :quantity
  ];
  for (const q of cases) {
    const { res, json } = await request(availabilityPath(STUDIO_ID, q));
    assert.equal(res.status, 400, `expected 400 for ${JSON.stringify(q)} got ${res.status} ${JSON.stringify(json)}`);
    assert.equal(json.error.code, 'INVALID_REQUEST');
    assertTraceId(json);
  }
  console.log(`A6-10 PASS invalid_query=400 cases=${cases.length}`);
});

test('A6-11 unknown studio -> 404; malformed id -> 404', async () => {
  reset();
  const unknown = await request(availabilityPath(UNKNOWN_ID, BASE_QUERY));
  assert.equal(unknown.res.status, 404);
  assert.equal(unknown.json.error.code, 'NOT_FOUND');
  assertTraceId(unknown.json);

  const malformed = await request(availabilityPath('not-a-uuid', BASE_QUERY));
  assert.equal(malformed.res.status, 404);
  assert.equal(malformed.json.error.code, 'NOT_FOUND');
  assertTraceId(malformed.json);
  console.log('A6-11 PASS unknown_studio=404 malformed_id=404');
});

test('A6-11b inactive studio -> 404; inactive/unknown equipment -> 404', async () => {
  reset();
  fakePrisma.studios.set(STUDIO_ID, makeStudio({ status: 'INACTIVE' }));
  const inactiveStudio = await request(availabilityPath(STUDIO_ID, BASE_QUERY));
  assert.equal(inactiveStudio.res.status, 404);
  fakePrisma.studios.set(STUDIO_ID, makeStudio());

  fakePrisma.equipmentRows.set(EQUIP_ID, makeEquipment({ status: 'INACTIVE' }));
  const inactiveEquip = await request(availabilityPath(STUDIO_ID, { ...BASE_QUERY, equipment: [`${EQUIP_ID}:1`] }));
  assert.equal(inactiveEquip.res.status, 404);
  assert.equal(inactiveEquip.json.error.code, 'NOT_FOUND');
  assertTraceId(inactiveEquip.json);
  fakePrisma.equipmentRows.set(EQUIP_ID, makeEquipment());

  const unknownEquip = await request(availabilityPath(STUDIO_ID, { ...BASE_QUERY, equipment: [`${UNKNOWN_ID}:1`] }));
  assert.equal(unknownEquip.res.status, 404);
  console.log('A6-11b PASS inactive_unknown=404');
});

// --- Pricing ----------------------------------------------------------------

test('A6-12 quote: studio 150000 x 2h + equipment 25000 x 1 x 2h = 350000, dpAmount 50000', async () => {
  reset();
  const { res, json } = await request('/quotes', {
    method: 'POST',
    body: { studioId: STUDIO_ID, startsAt: START, durationHours: 2, equipment: [{ equipmentId: EQUIP_ID, quantity: 1 }] },
  });
  assert.equal(res.status, 200, JSON.stringify(json));
  assert.equal(json.currency, 'IDR');
  assert.equal(json.studioSubtotal, '300000');
  assert.equal(json.equipmentSubtotal, '50000');
  assert.equal(json.total, '350000');
  assert.equal(json.dpAmount, '50000');
  assert.equal(json.durationHours, 2);
  assert.equal(json.available, true);
  assert.deepEqual(json.reasons, []);
  // all money values are strings
  for (const k of ['studioSubtotal', 'equipmentSubtotal', 'total', 'dpAmount']) assert.equal(typeof json[k], 'string');
  assert.equal(json.lines.length, 2);
  const studioLine = json.lines.find((l) => l.lineType === 'STUDIO');
  const equipLine = json.lines.find((l) => l.lineType === 'EQUIPMENT');
  assert.equal(studioLine.sourceId, STUDIO_ID);
  assert.equal(studioLine.quantity, 2);
  assert.equal(studioLine.unitPrice, '150000');
  assert.equal(studioLine.lineAmount, '300000');
  assert.equal(equipLine.sourceId, EQUIP_ID);
  assert.equal(equipLine.quantity, 1);
  assert.equal(equipLine.unitPrice, '25000');
  assert.equal(equipLine.lineAmount, '50000');
  console.log('A6-12 PASS quote_350000_dp50000=true');
});

test('A6-13 quote: total below 50000 -> dpAmount = total', async () => {
  reset();
  const { res, json } = await request('/quotes', {
    method: 'POST',
    body: { studioId: STUDIO2_ID, startsAt: START, durationHours: 1 },
  });
  assert.equal(res.status, 200, JSON.stringify(json));
  assert.equal(json.total, '10000');
  assert.equal(json.dpAmount, '10000');
  assert.equal(json.dpAmount, json.total);
  console.log('A6-13 PASS dp_equals_total_below_min=true');
});

test('A6-14 quote: DP_FIXED_AMOUNT env override honoured (restore env afterwards)', async () => {
  reset();
  const had = Object.prototype.hasOwnProperty.call(process.env, 'DP_FIXED_AMOUNT');
  const prev = process.env.DP_FIXED_AMOUNT;
  try {
    process.env.DP_FIXED_AMOUNT = '10000';
    const { res, json } = await request('/quotes', { method: 'POST', body: { studioId: STUDIO_ID, startsAt: START, durationHours: 1 } });
    assert.equal(res.status, 200, JSON.stringify(json));
    assert.equal(json.total, '150000');
    assert.equal(json.dpAmount, '10000');
  } finally {
    if (had) process.env.DP_FIXED_AMOUNT = prev;
    else delete process.env.DP_FIXED_AMOUNT;
  }
  // default restored
  const after = await request('/quotes', { method: 'POST', body: { studioId: STUDIO_ID, startsAt: START, durationHours: 1 } });
  assert.equal(after.json.dpAmount, '50000');
  console.log('A6-14 PASS dp_env_override=true restored=true');
});

test('A6-14b DP_FIXED_AMOUNT empty/whitespace -> DP_CONFIG_INVALID; unset -> default 50000', async () => {
  reset();
  const had = Object.prototype.hasOwnProperty.call(process.env, 'DP_FIXED_AMOUNT');
  const prev = process.env.DP_FIXED_AMOUNT;
  const body = { studioId: STUDIO_ID, startsAt: START, durationHours: 1 };
  try {
    process.env.DP_FIXED_AMOUNT = '';
    const empty = await request('/quotes', { method: 'POST', body });
    assert.equal(empty.res.status, 500, JSON.stringify(empty.json));
    assert.equal(empty.json.error.code, 'DP_CONFIG_INVALID');
    assertTraceId(empty.json);

    process.env.DP_FIXED_AMOUNT = '   ';
    const whitespace = await request('/quotes', { method: 'POST', body });
    assert.equal(whitespace.res.status, 500, JSON.stringify(whitespace.json));
    assert.equal(whitespace.json.error.code, 'DP_CONFIG_INVALID');
    assertTraceId(whitespace.json);
  } finally {
    if (had) process.env.DP_FIXED_AMOUNT = prev;
    else delete process.env.DP_FIXED_AMOUNT;
  }
  const unset = await request('/quotes', { method: 'POST', body });
  assert.equal(unset.res.status, 200, JSON.stringify(unset.json));
  assert.equal(unset.json.dpAmount, '50000');
  console.log('A6-14b PASS dp_empty_invalid=true default_restored=true');
});

test('A6-15 quote invalid body -> 400 INVALID_REQUEST', async () => {
  reset();
  const valid = { studioId: STUDIO_ID, startsAt: START, durationHours: 1 };
  const cases = [
    {}, // missing
    { ...valid, studioId: 'not-a-uuid' },
    { ...valid, studioId: UNKNOWN_ID === STUDIO_ID ? 'x' : 'not-a-uuid' },
    { ...valid, startsAt: 'not-a-date' },
    { ...valid, startsAt: '2026-12-07' },
    { ...valid, durationHours: 0 },
    { ...valid, durationHours: 1.5 },
    { ...valid, durationHours: 25 },
    { ...valid, durationHours: '1' }, // string not number
    { ...valid, equipment: [{ equipmentId: 'not-a-uuid', quantity: 1 }] },
    { ...valid, equipment: [{ equipmentId: EQUIP_ID, quantity: 0 }] },
    { ...valid, equipment: [{ equipmentId: EQUIP_ID, quantity: 1.5 }] },
    { ...valid, equipment: [{ equipmentId: EQUIP_ID }] },
    { ...valid, equipment: [{ equipmentId: EQUIP_ID, quantity: 1, bogus: true }] },
    { ...valid, equipment: Array.from({ length: 11 }, () => ({ equipmentId: EQUIP_ID, quantity: 1 })) }, // max 10
    { ...valid, bogus: true }, // unknown prop
  ];
  for (const body of cases) {
    const { res, json } = await request('/quotes', { method: 'POST', body });
    assert.equal(res.status, 400, `expected 400 got ${res.status} for ${JSON.stringify(body)} :: ${JSON.stringify(json)}`);
    assert.equal(json.error.code, 'INVALID_REQUEST');
    assertTraceId(json);
  }
  console.log(`A6-15 PASS quote_invalid_body=400 cases=${cases.length}`);
});

test('A6-15b quote unknown studio -> 404; unknown equipment -> 404; rate not configured -> 400', async () => {
  reset();
  const unknownStudio = await request('/quotes', { method: 'POST', body: { studioId: UNKNOWN_ID, startsAt: START, durationHours: 1 } });
  assert.equal(unknownStudio.res.status, 404);

  const unknownEquip = await request('/quotes', { method: 'POST', body: { studioId: STUDIO_ID, startsAt: START, durationHours: 1, equipment: [{ equipmentId: UNKNOWN_ID, quantity: 1 }] } });
  assert.equal(unknownEquip.res.status, 404);

  // studio rate missing -> 400 STUDIO_RATE_NOT_CONFIGURED
  fakePrisma.studios.set(STUDIO_ID, makeStudio({ hourlyRate: null }));
  const noRate = await request('/quotes', { method: 'POST', body: { studioId: STUDIO_ID, startsAt: START, durationHours: 1 } });
  assert.equal(noRate.res.status, 400);
  assert.equal(noRate.json.error.code, 'STUDIO_RATE_NOT_CONFIGURED');
  assertTraceId(noRate.json);
  fakePrisma.studios.set(STUDIO_ID, makeStudio());
  console.log('A6-15b PASS unknown=404 rate_not_configured=400');
});

// --- Pure computation -------------------------------------------------------

test('A6-16 computeQuote pure computation exported (BigInt internally, string output)', () => {
  const q = computeQuote({
    studioId: STUDIO_ID,
    studioName: 'Studio Melodi',
    hourlyRate: 150000n,
    durationHours: 2,
    startsAt: new Date(START),
    endsAt: new Date('2026-12-07T04:00:00.000Z'),
    equipment: [{ equipmentId: EQUIP_ID, name: 'Microphone', quantity: 1, rate: 25000n }],
    dpFixedAmount: 50000n,
    available: true,
    reasons: [],
  });
  assert.equal(q.total, '350000');
  assert.equal(q.dpAmount, '50000');
  assert.equal(q.studioSubtotal, '300000');
  assert.equal(q.equipmentSubtotal, '50000');
  assert.equal(q.currency, 'IDR');
  assert.equal(typeof q.total, 'string');
  // no persistence fields
  assert.equal('priceSnapshotId' in q, false);
  console.log('A6-16 PASS computeQuote_pure=true');
});

// A10 (MVP H7): uniform error envelope -> non-empty string traceId.
function assertTraceId(json) {
  assert.ok(json && typeof json === 'object' && json.error, 'error body present');
  assert.equal(typeof json.error.traceId, 'string', 'error.traceId is a string');
  assert.ok(json.error.traceId.length > 0, 'error.traceId non-empty');
}
