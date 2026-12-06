// B3 (MVP H8): schedule blocks. Embedded Postgres; real Prisma + services + HTTP.
// Availability blocked (STUDIO_BLOCKED / EQUIPMENT_UNAVAILABLE), CRUD, validation 400, 403.
// Run after `npm run build`: node --test apps/api/test/b3-schedule-blocks.test.mjs
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { PrismaClient } from '@prisma/client';
import { config, startPostgres, stopPostgres } from '../../../scripts/pg-dev.mjs';

const require = createRequire(import.meta.url);
const ROOT = resolve(import.meta.dirname, '../../..');
const SCHEMA = resolve(ROOT, 'apps/api/prisma/schema.prisma');
const PRISMA_CLI = resolve(ROOT, 'apps/api/node_modules/prisma/build/index.js');

const { NestFactory } = require('@nestjs/core');
const { Module } = require('@nestjs/common');
const { SESSION_COOKIE, SessionService } = require('../dist/auth/session.service.js');
const { OriginGuard } = require('../dist/auth/origin.guard.js');
const { SessionAuthGuard } = require('../dist/auth/session-auth.guard.js');
const { PermissionsGuard } = require('../dist/rbac/permissions.guard.js');
const { RbacService } = require('../dist/rbac/rbac.service.js');
const { HttpErrorFilter } = require('../dist/common/http-error.filter.js');
const { PRISMA_CLIENT } = require('../dist/common/prisma-client.token.js');
const { EquipmentBlocksController, StudioBlocksController } = require('../dist/blocks/blocks.controller.js');
const { BlocksService } = require('../dist/blocks/blocks.service.js');
const { AvailabilityService } = require('../dist/availability/availability.service.js');

const DB = 'vms_b3';
const STUDIO_ID = 'b3a00001-0000-4000-8000-000000000001';
const EQUIP_ID = 'b3a00002-0000-4000-8000-000000000001';
const USER_ID = 'b3a00004-0000-4000-8000-000000000001';
const NOW = new Date('2026-12-06T00:00:00.000Z'); // Sunday 07:00 local Jakarta
const BOOK_START = '2026-12-07T03:00:00.000Z'; // Monday 10:00 local, 2h

let instance; let prisma; let app; let baseUrl; let sessionService; let granted; let savedDatabaseUrl; let savedAppTz;

function urlFor(database) { const u = new URL(config().url); u.pathname = `/${database}`; return u.toString(); }
async function adminClient() { const u = new URL(config().url); return new pg.Client({ host: '127.0.0.1', port: config().port, user: config().user, password: decodeURIComponent(u.password), database: 'postgres' }); }
async function resetDatabase(database, create) { const admin = await adminClient(); await admin.connect(); try { await admin.query('SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()', [database]); await admin.query(`DROP DATABASE IF EXISTS "${database}"`); if (create) await admin.query(`CREATE DATABASE "${database}"`); } finally { await admin.end(); } }

let cookie;

before(async () => {
  savedDatabaseUrl = process.env.DATABASE_URL; savedAppTz = process.env.APP_TIMEZONE;
  process.env.APP_TIMEZONE = 'Asia/Jakarta';
  instance = await startPostgres();
  const url = urlFor(DB); await resetDatabase(DB, true);
  execFileSync(process.execPath, [PRISMA_CLI, 'migrate', 'deploy', '--schema', SCHEMA], { cwd: ROOT, env: { ...process.env, DATABASE_URL: url }, encoding: 'utf8' });
  process.env.DATABASE_URL = url;
  prisma = new PrismaClient();

  await prisma.user.create({ data: { id: USER_ID, fullName: 'Mgr', email: `mgr-${randomUUID()}@example.test`, accountStatus: 'ACTIVE', emailVerifiedAt: new Date(), phone: null, passwordHash: null } });
  await prisma.studio.create({ data: { id: STUDIO_ID, name: 'Studio Melodi', hourlyRate: 150000n, status: 'ACTIVE', startGranularityMinutes: 15 } });
  await prisma.studioOperatingHour.createMany({ data: Array.from({ length: 7 }, (_, d) => ({ studioId: STUDIO_ID, dayOfWeek: d, opensAt: new Date(Date.UTC(1970, 0, 1, 9, 0)), closesAt: new Date(Date.UTC(1970, 0, 1, 21, 0)) })) });
  await prisma.equipment.create({ data: { id: EQUIP_ID, name: 'Mic', totalQuantity: 4, rate: 25000n, status: 'ACTIVE' } });

  sessionService = new SessionService(prisma);
  // F4: GET/DELETE /studio-blocks need studio:block:resolve; POST needs studio:block:create.
  granted = new Set(['studio:block:create', 'studio:block:resolve', 'equipment:block:manage']);

  class TestAppModule {}
  Module({
    controllers: [StudioBlocksController, EquipmentBlocksController],
    providers: [
      { provide: PRISMA_CLIENT, useValue: prisma },
      { provide: SessionService, useValue: sessionService },
      { provide: RbacService, useValue: { hasPermission: async (_u, code) => granted.has(code), getEffectivePermissions: async () => granted } },
      { provide: BlocksService, useValue: new BlocksService(prisma) },
      OriginGuard, SessionAuthGuard, PermissionsGuard,
    ],
  })(TestAppModule);
  app = await NestFactory.create(TestAppModule, { logger: false });
  app.useGlobalFilters(new HttpErrorFilter());
  await app.listen(0, '127.0.0.1');
  baseUrl = await app.getUrl();

  const { rawToken } = await sessionService.issue(USER_ID);
  cookie = `${SESSION_COOKIE}=${rawToken}`;
});

after(async () => {
  if (app) await app.close();
  if (prisma) await prisma.$disconnect();
  await resetDatabase(DB, false);
  if (instance) await stopPostgres(instance);
  if (savedDatabaseUrl === undefined) delete process.env.DATABASE_URL; else process.env.DATABASE_URL = savedDatabaseUrl;
  if (savedAppTz === undefined) delete process.env.APP_TIMEZONE; else process.env.APP_TIMEZONE = savedAppTz;
});

async function request(path, { method = 'GET', body, cookie: ck, origin } = {}) {
  const headers = { 'content-type': 'application/json' };
  if (ck) headers.cookie = ck;
  if (origin) headers.origin = origin;
  const res = await fetch(`${baseUrl}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text(); let json = null; try { json = JSON.parse(text); } catch { json = null; }
  return { res, text, json };
}

const availability = () => new AvailabilityService(prisma, () => new Date(NOW.getTime()));

test('B3 studio blocks CRUD + validation + 403', async () => {
  // create
  const created = await request('/studio-blocks', { method: 'POST', cookie, body: { studioId: STUDIO_ID, startsAt: '2026-12-07T04:00:00.000Z', endsAt: '2026-12-07T06:00:00.000Z', reason: 'setup' } });
  assert.equal(created.res.status, 201, created.text);
  assert.equal(created.json.studioId, STUDIO_ID);
  assert.equal(created.json.reason, 'setup');
  const blockId = created.json.id;

  // list
  const list = await request(`/studio-blocks?studioId=${STUDIO_ID}`, { cookie });
  assert.equal(list.res.status, 200);
  assert.ok(list.json.some((b) => b.id === blockId));

  // delete
  const del = await request(`/studio-blocks/${blockId}`, { method: 'DELETE', cookie });
  assert.equal(del.res.status, 204);
  const listAfter = await request(`/studio-blocks?studioId=${STUDIO_ID}`, { cookie });
  assert.ok(!listAfter.json.some((b) => b.id === blockId));

  // validation 400: endsAt <= startsAt
  const badRange = await request('/studio-blocks', { method: 'POST', cookie, body: { studioId: STUDIO_ID, startsAt: '2026-12-07T06:00:00.000Z', endsAt: '2026-12-07T04:00:00.000Z' } });
  assert.equal(badRange.res.status, 400);
  // validation 400: bad uuid
  const badId = await request('/studio-blocks', { method: 'POST', cookie, body: { studioId: 'nope', startsAt: '2026-12-07T04:00:00.000Z', endsAt: '2026-12-07T06:00:00.000Z' } });
  assert.equal(badId.res.status, 400);
  // validation 400: unknown prop
  const unknownProp = await request('/studio-blocks', { method: 'POST', cookie, body: { studioId: STUDIO_ID, startsAt: '2026-12-07T04:00:00.000Z', endsAt: '2026-12-07T06:00:00.000Z', foo: 1 } });
  assert.equal(unknownProp.res.status, 400);

  // 403 without permission
  granted.clear();
  const forbidden = await request('/studio-blocks', { method: 'POST', cookie, body: { studioId: STUDIO_ID, startsAt: '2026-12-07T04:00:00.000Z', endsAt: '2026-12-07T06:00:00.000Z' } });
  assert.equal(forbidden.res.status, 403);
  assert.equal(forbidden.json.error.code, 'FORBIDDEN');
  granted.add('studio:block:create'); granted.add('studio:block:resolve'); granted.add('equipment:block:manage');
});

// F4 (H8 follow-up): GET + DELETE /studio-blocks require studio:block:resolve (not studio:block:create).
test('F4 GET/DELETE /studio-blocks use studio:block:resolve; equipment blocks keep equipment:block:manage', async () => {
  // create a block as studio:block:create holder
  const created = await request('/studio-blocks', { method: 'POST', cookie, body: { studioId: STUDIO_ID, startsAt: '2026-12-07T04:00:00.000Z', endsAt: '2026-12-07T06:00:00.000Z' } });
  assert.equal(created.res.status, 201, created.text);
  const blockId = created.json.id;

  // studio:block:create alone is NOT enough for GET or DELETE
  granted.clear(); granted.add('studio:block:create');
  const listDenied = await request(`/studio-blocks?studioId=${STUDIO_ID}`, { cookie });
  assert.equal(listDenied.res.status, 403);
  assert.equal(listDenied.json.error.code, 'FORBIDDEN');
  const delDenied = await request(`/studio-blocks/${blockId}`, { method: 'DELETE', cookie });
  assert.equal(delDenied.res.status, 403);
  // POST with studio:block:create still works
  const createdAgain = await request('/studio-blocks', { method: 'POST', cookie, body: { studioId: STUDIO_ID, startsAt: '2026-12-08T04:00:00.000Z', endsAt: '2026-12-08T06:00:00.000Z' } });
  assert.equal(createdAgain.res.status, 201, createdAgain.text);

  // studio:block:resolve grants GET + DELETE
  granted.clear(); granted.add('studio:block:resolve');
  const listOk = await request(`/studio-blocks?studioId=${STUDIO_ID}`, { cookie });
  assert.equal(listOk.res.status, 200);
  assert.ok(listOk.json.some((b) => b.id === blockId));
  const delOk = await request(`/studio-blocks/${blockId}`, { method: 'DELETE', cookie });
  assert.equal(delOk.res.status, 204);

  // equipment blocks keep equipment:block:manage (no resolve code exists)
  granted.clear(); granted.add('equipment:block:manage');
  const eqList = await request(`/equipment-blocks?equipmentId=${EQUIP_ID}`, { cookie });
  assert.equal(eqList.res.status, 200);

  // restore full grant set for subsequent tests
  granted.clear(); granted.add('studio:block:create'); granted.add('studio:block:resolve'); granted.add('equipment:block:manage');
});

test('B3 equipment blocks CRUD + validation + 403', async () => {
  const created = await request('/equipment-blocks', { method: 'POST', cookie, body: { equipmentId: EQUIP_ID, quantity: 2, startsAt: '2026-12-07T03:00:00.000Z', endsAt: '2026-12-07T05:00:00.000Z', reason: 'repair' } });
  assert.equal(created.res.status, 201, created.text);
  assert.equal(created.json.quantity, 2);
  const blockId = created.json.id;

  const list = await request(`/equipment-blocks?equipmentId=${EQUIP_ID}`, { cookie });
  assert.ok(list.json.some((b) => b.id === blockId));

  const del = await request(`/equipment-blocks/${blockId}`, { method: 'DELETE', cookie });
  assert.equal(del.res.status, 204);

  // quantity must be positive integer
  const badQty = await request('/equipment-blocks', { method: 'POST', cookie, body: { equipmentId: EQUIP_ID, quantity: 0, startsAt: '2026-12-07T03:00:00.000Z', endsAt: '2026-12-07T05:00:00.000Z' } });
  assert.equal(badQty.res.status, 400);
  const badRange = await request('/equipment-blocks', { method: 'POST', cookie, body: { equipmentId: EQUIP_ID, quantity: 1, startsAt: '2026-12-07T05:00:00.000Z', endsAt: '2026-12-07T03:00:00.000Z' } });
  assert.equal(badRange.res.status, 400);

  granted.clear();
  const forbidden = await request('/equipment-blocks', { method: 'POST', cookie, body: { equipmentId: EQUIP_ID, quantity: 1, startsAt: '2026-12-07T03:00:00.000Z', endsAt: '2026-12-07T05:00:00.000Z' } });
  assert.equal(forbidden.res.status, 403);
  granted.add('studio:block:create'); granted.add('studio:block:resolve'); granted.add('equipment:block:manage');
});

test('B3 availability: studio block -> STUDIO_BLOCKED; equipment block reduces stock -> EQUIPMENT_UNAVAILABLE', async () => {
  const baseArgs = { studioId: STUDIO_ID, startsAt: new Date(BOOK_START), durationHours: 2, equipment: [] };

  // baseline available (Monday 10:00 local, in hours, no conflicts)
  const ok = await availability().checkStudioAvailability(baseArgs);
  assert.equal(ok.available, true, JSON.stringify(ok.reasons));

  // studio block overlapping requested BLOCKED range [start, end+2h)
  const svc = new BlocksService(prisma);
  const sBlock = await svc.createStudioBlock({ studioId: STUDIO_ID, startsAt: new Date('2026-12-07T05:00:00.000Z'), endsAt: new Date('2026-12-07T07:00:00.000Z') }, USER_ID);
  const blocked = await availability().checkStudioAvailability(baseArgs);
  assert.equal(blocked.available, false);
  assert.ok(blocked.reasons.includes('STUDIO_BLOCKED'), JSON.stringify(blocked.reasons));
  await svc.deleteStudioBlock(sBlock.id);

  // equipment block reduces stock
  const withEquip = { ...baseArgs, equipment: [{ equipmentId: EQUIP_ID, quantity: 3 }] };
  const okEquip = await availability().checkStudioAvailability(withEquip);
  assert.equal(okEquip.available, true, JSON.stringify(okEquip.reasons));
  const eBlock = await svc.createEquipmentBlock({ equipmentId: EQUIP_ID, quantity: 2, startsAt: new Date('2026-12-07T03:00:00.000Z'), endsAt: new Date('2026-12-07T05:00:00.000Z') }, USER_ID);
  const equipBlocked = await availability().checkStudioAvailability(withEquip);
  assert.equal(equipBlocked.available, false);
  assert.ok(equipBlocked.reasons.includes('EQUIPMENT_UNAVAILABLE'), JSON.stringify(equipBlocked.reasons));
  // available reduced to 0 (total 4, blocked 2, requested 3)
  const eq = equipBlocked.equipment.find((e) => e.equipmentId === EQUIP_ID);
  assert.equal(eq.available, 0);
  await svc.deleteEquipmentBlock(eBlock.id);
});
