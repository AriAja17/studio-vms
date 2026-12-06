// A5 (MVP H2): Studio + Equipment catalog HTTP tests.
// Run after `npm run build`: node --test apps/api/test/a5-catalog-http.test.mjs
// Nest test module with fakes; no database required.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { NestFactory } = require('@nestjs/core');
const { Module } = require('@nestjs/common');
const { SESSION_COOKIE, SessionService } = require('../dist/auth/session.service.js');
const { SessionAuthGuard } = require('../dist/auth/session-auth.guard.js');
const { OriginGuard } = require('../dist/auth/origin.guard.js');
const { PermissionsGuard } = require('../dist/rbac/permissions.guard.js');
const { RbacService } = require('../dist/rbac/rbac.service.js');
const { StudioController } = require('../dist/catalog/studio.controller.js');
const { EquipmentController } = require('../dist/catalog/equipment.controller.js');
const { StudioService } = require('../dist/catalog/studio.service.js');
const { EquipmentService } = require('../dist/catalog/equipment.service.js');
const { HttpErrorFilter } = require('../dist/common/http-error.filter.js');
const { PRISMA_CLIENT } = require('../dist/common/prisma-client.token.js');

const ACTIVE_USER = {
  id: 'user-active',
  fullName: 'Active User',
  email: 'active@example.test',
  accountStatus: 'ACTIVE',
};

const STUDIO_VIEW = {
  id: 'studio-1',
  name: 'Studio Melodi',
  description: null,
  hourlyRate: '150000',
  status: 'ACTIVE',
  facilities: 'AC, Sound System, Keyboard',
  startGranularityMinutes: 15,
  operatingHours: [{ dayOfWeek: 1, opensAt: '09:00', closesAt: '21:00' }],
};

const INACTIVE_STUDIO_VIEW = { ...STUDIO_VIEW, id: 'studio-old', name: 'Studio Lama', status: 'INACTIVE' };

const EQUIPMENT_VIEW = {
  id: 'equip-1',
  name: 'Microphone Shure SM58',
  totalQuantity: 4,
  rentalPriceMethod: null,
  rate: '25000',
  status: 'ACTIVE',
};

class FakeStudioService {
  constructor() {
    this.calls = [];
    this.active = [STUDIO_VIEW];
    this.all = [STUDIO_VIEW, INACTIVE_STUDIO_VIEW];
    this.studio = STUDIO_VIEW;
    this.updated = STUDIO_VIEW;
  }

  async listActive() { this.calls.push(['listActive']); return this.active; }
  async listAll() { this.calls.push(['listAll']); return this.all; }
  async get(id) { this.calls.push(['get', id]); return this.studio; }
  async create(input) { this.calls.push(['create', input]); return { ...STUDIO_VIEW, ...input, hourlyRate: input.hourlyRate.toString(), id: 'studio-new' }; }
  async update(id, input) { this.calls.push(['update', id, input]); return this.updated; }
  async deactivate(id) { this.calls.push(['deactivate', id]); }

  called(name) { return this.calls.some((c) => c[0] === name); }
}

class FakeEquipmentService {
  constructor() {
    this.calls = [];
    this.active = [EQUIPMENT_VIEW];
    this.all = [EQUIPMENT_VIEW, { ...EQUIPMENT_VIEW, id: 'equip-old', status: 'INACTIVE' }];
    this.equipment = EQUIPMENT_VIEW;
    this.updated = EQUIPMENT_VIEW;
    this.removed = true;
  }

  async listActive() { this.calls.push(['listActive']); return this.active; }
  async listAll() { this.calls.push(['listAll']); return this.all; }
  async get(id) { this.calls.push(['get', id]); return this.equipment; }
  async create(input) { this.calls.push(['create', input]); return { ...EQUIPMENT_VIEW, ...input, rate: input.rate.toString(), id: 'equip-new' }; }
  async update(id, input) { this.calls.push(['update', id, input]); return this.updated; }
  async remove(id) { this.calls.push(['remove', id]); return this.removed; }

  called(name) { return this.calls.some((c) => c[0] === name); }
}

class FakeRbacService {
  constructor() { this.granted = new Set(); }
  async hasPermission(_userId, code) { return this.granted.has(code); }
  async getEffectivePermissions() { return new Set(this.granted); }
  async listRoles() { return []; }
}

// Minimal in-memory Prisma stand-in (user lookup + auth_sessions CRUD).
class FakePrisma {
  constructor() {
    this.users = new Map();
    this.sessions = [];
    this.seq = 0;
    this.user = {
      findUnique: async ({ where }) => {
        if (where.id) return this.users.get(where.id) ?? null;
        return null;
      },
    };
    this.authSession = {
      create: async ({ data }) => {
        this.seq += 1;
        const row = { id: `session-${this.seq}`, userId: data.userId, sessionHash: data.sessionHash, createdAt: new Date(), expiresAt: data.expiresAt };
        this.sessions.push(row);
        return row;
      },
      findFirst: async ({ where }) => {
        const expiresAt = where.expiresAt?.gt;
        return this.sessions.find((row) => row.sessionHash === where.sessionHash && (!expiresAt || row.expiresAt.getTime() > expiresAt.getTime())) ?? null;
      },
      deleteMany: async ({ where }) => {
        const before = this.sessions.length;
        this.sessions = this.sessions.filter((row) => row.sessionHash !== where.sessionHash);
        return { count: before - this.sessions.length };
      },
    };
  }

  addUser(user) { this.users.set(user.id, { ...user }); }
}

let app;
let baseUrl;
let fakeStudios;
let fakeEquipment;
let fakeRbac;
let fakePrisma;
let sessionService;

before(async () => {
  fakeStudios = new FakeStudioService();
  fakeEquipment = new FakeEquipmentService();
  fakeRbac = new FakeRbacService();
  fakePrisma = new FakePrisma();
  fakePrisma.addUser(ACTIVE_USER);

  class TestAppModule {}
  Module({
    controllers: [StudioController, EquipmentController],
    providers: [
      { provide: StudioService, useValue: fakeStudios },
      { provide: EquipmentService, useValue: fakeEquipment },
      { provide: RbacService, useValue: fakeRbac },
      { provide: PRISMA_CLIENT, useValue: fakePrisma },
      { provide: SessionService, useFactory: (prisma) => new SessionService(prisma), inject: [PRISMA_CLIENT] },
      OriginGuard,
      SessionAuthGuard,
      PermissionsGuard,
    ],
  })(TestAppModule);

  app = await NestFactory.create(TestAppModule, { logger: false });
  app.useGlobalFilters(new HttpErrorFilter());
  await app.listen(0, '127.0.0.1');
  baseUrl = await app.getUrl();
  sessionService = app.get(SessionService);
});

after(async () => {
  if (app) await app.close();
});

async function request(path, { method = 'GET', body, cookie, origin } = {}) {
  const headers = {};
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (cookie) headers.cookie = cookie;
  if (origin) headers.origin = origin;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { json = null; }
  return { res, text, json };
}

async function loginCookie(permissions = []) {
  fakeRbac.granted = new Set(permissions);
  const { rawToken } = await sessionService.issue(ACTIVE_USER.id);
  return `${SESSION_COOKIE}=${rawToken}`;
}

const VALID_STUDIO = {
  name: 'Studio Baru',
  hourlyRate: 150000,
  operatingHours: [{ dayOfWeek: 1, opensAt: '09:00', closesAt: '17:00' }],
};

// --- Studios -----------------------------------------------------------------

test('A5-01 GET /studios anonymous returns only active (listActive; inactive never returned)', async () => {
  fakeStudios.calls = [];
  const { res, json } = await request('/studios');
  assert.equal(res.status, 200);
  assert.equal(fakeStudios.called('listActive'), true);
  assert.equal(fakeStudios.called('listAll'), false);
  assert.equal(json.length, 1);
  assert.equal(json.every((s) => s.status === 'ACTIVE'), true);
  assert.equal(json.some((s) => s.status === 'INACTIVE'), false);
  // Response shape: id, name, description, hourlyRate as string, status, facilities, startGranularityMinutes, operatingHours.
  const s = json[0];
  assert.equal(typeof s.hourlyRate, 'string');
  assert.ok(Array.isArray(s.operatingHours));
  for (const k of ['id', 'name', 'description', 'status', 'facilities', 'startGranularityMinutes']) assert.ok(k in s, k);
  console.log('A5-01 PASS anonymous_active_only=true');
});

test('A5-02 GET /studios anonymous ?status=all -> 401 (session required); listAll not called', async () => {
  fakeStudios.calls = [];
  const { res, json } = await request('/studios?status=all');
  assert.equal(res.status, 401);
  assert.equal(json.error.code, 'UNAUTHENTICATED');
  assertTraceId(json);
  assert.equal(fakeStudios.called('listAll'), false);
  assert.equal(fakeStudios.called('listActive'), false);
  console.log('A5-02 PASS anonymous_status_all=401');
});

test('A5-02b GET /studios ?status=all with session + studio:read -> listAll', async () => {
  fakeStudios.calls = [];
  const cookie = await loginCookie(['studio:read']);
  const { res, json } = await request('/studios?status=all', { cookie });
  assert.equal(res.status, 200);
  assert.equal(fakeStudios.called('listAll'), true);
  assert.equal(json.length, 2);
  console.log('A5-02b PASS status_all_with_permission=listAll');
});

test('A5-02c GET /studios ?status=all with session but without studio:read -> 403', async () => {
  fakeStudios.calls = [];
  const cookie = await loginCookie([]);
  const { res, json } = await request('/studios?status=all', { cookie });
  assert.equal(res.status, 403);
  assert.equal(json.error.code, 'FORBIDDEN');
  assertTraceId(json);
  assert.equal(fakeStudios.called('listAll'), false);
  console.log('A5-02c PASS status_all_without_permission=403');
});

test('A5-03 POST /studios without cookie -> 401 UNAUTHENTICATED', async () => {
  fakeStudios.calls = [];
  const { res, json } = await request('/studios', { method: 'POST', body: VALID_STUDIO });
  assert.equal(res.status, 401);
  assert.equal(json.error.code, 'UNAUTHENTICATED');
  assertTraceId(json);
  assert.equal(fakeStudios.called('create'), false);
  console.log('A5-03 PASS create_no_cookie=401');
});

test('A5-04 POST /studios with session but without studio:create -> 403 FORBIDDEN', async () => {
  fakeStudios.calls = [];
  const cookie = await loginCookie([]);
  const { res, json } = await request('/studios', { method: 'POST', body: VALID_STUDIO, cookie });
  assert.equal(res.status, 403);
  assert.equal(json.error.code, 'FORBIDDEN');
  assertTraceId(json);
  assert.equal(fakeStudios.called('create'), false);
  console.log('A5-04 PASS create_without_permission=403');
});

test('A5-05 POST /studios with studio:create -> 201; service receives parsed input (hourlyRate BigInt)', async () => {
  fakeStudios.calls = [];
  const cookie = await loginCookie(['studio:create']);
  const { res } = await request('/studios', { method: 'POST', body: VALID_STUDIO, cookie });
  assert.equal(res.status, 201);
  const createCall = fakeStudios.calls.find((c) => c[0] === 'create');
  assert.ok(createCall, 'service create called');
  const input = createCall[1];
  assert.equal(input.name, 'Studio Baru');
  assert.equal(typeof input.hourlyRate, 'bigint');
  assert.equal(input.hourlyRate.toString(), '150000');
  assert.equal(input.status, 'ACTIVE');
  assert.equal(input.startGranularityMinutes, 15);
  assert.deepEqual(input.operatingHours, [{ dayOfWeek: 1, opensAt: '09:00', closesAt: '17:00' }]);
  console.log('A5-05 PASS create=201 hourlyRate_bigint=true');
});

test('A5-05b POST /studios accepts numeric-string hourlyRate, converts to BigInt', async () => {
  fakeStudios.calls = [];
  const cookie = await loginCookie(['studio:create']);
  const { res } = await request('/studios', {
    method: 'POST', cookie,
    body: { name: 'X', hourlyRate: '200000' },
  });
  assert.equal(res.status, 201);
  const input = fakeStudios.calls.find((c) => c[0] === 'create')[1];
  assert.equal(typeof input.hourlyRate, 'bigint');
  assert.equal(input.hourlyRate.toString(), '200000');
  console.log('A5-05b PASS numeric_string_rate_to_bigint=true');
});

test('A5-06 POST /studios invalid body (empty name) -> 400 INVALID_REQUEST; service not called', async () => {
  fakeStudios.calls = [];
  const cookie = await loginCookie(['studio:create']);
  const { res, json } = await request('/studios', { method: 'POST', body: { ...VALID_STUDIO, name: '' }, cookie });
  assert.equal(res.status, 400);
  assert.equal(json.error.code, 'INVALID_REQUEST');
  assertTraceId(json);
  assert.equal(fakeStudios.called('create'), false);
  console.log('A5-06 PASS empty_name=400 service_not_called=true');
});

test('A5-07 POST /studios invalid hours (day 7; opensAt >= closesAt) -> 400', async () => {
  const cookie = await loginCookie(['studio:create']);
  fakeStudios.calls = [];
  const day7 = await request('/studios', {
    method: 'POST', cookie,
    body: { ...VALID_STUDIO, operatingHours: [{ dayOfWeek: 7, opensAt: '09:00', closesAt: '17:00' }] },
  });
  assert.equal(day7.res.status, 400);
  assert.equal(day7.json.error.code, 'INVALID_REQUEST');
  assertTraceId(day7.json);
  const badOrder = await request('/studios', {
    method: 'POST', cookie,
    body: { ...VALID_STUDIO, operatingHours: [{ dayOfWeek: 1, opensAt: '17:00', closesAt: '09:00' }] },
  });
  assert.equal(badOrder.res.status, 400);
  const equal = await request('/studios', {
    method: 'POST', cookie,
    body: { ...VALID_STUDIO, operatingHours: [{ dayOfWeek: 1, opensAt: '09:00', closesAt: '09:00' }] },
  });
  assert.equal(equal.res.status, 400);
  assert.equal(fakeStudios.called('create'), false);
  console.log('A5-07 PASS day7=400 opens_at_gte_closes_at=400');
});

test('A5-08 POST /studios unknown property -> 400', async () => {
  fakeStudios.calls = [];
  const cookie = await loginCookie(['studio:create']);
  const { res, json } = await request('/studios', { method: 'POST', body: { ...VALID_STUDIO, bogus: true }, cookie });
  assert.equal(res.status, 400);
  assert.equal(json.error.code, 'INVALID_REQUEST');
  assertTraceId(json);
  assert.equal(fakeStudios.called('create'), false);
  console.log('A5-08 PASS unknown_property=400');
});

test('A5-09 PATCH /studios/:id missing -> 404 NOT_FOUND', async () => {
  const cookie = await loginCookie(['studio:update']);
  fakeStudios.updated = null;
  const { res, json } = await request('/studios/nope', { method: 'PATCH', body: { name: 'X' }, cookie });
  assert.equal(res.status, 404);
  assert.equal(json.error.code, 'NOT_FOUND');
  assertTraceId(json);
  fakeStudios.updated = STUDIO_VIEW;
  console.log('A5-09 PASS patch_missing=404');
});

test('A5-10 DELETE /studios/:id with studio:update -> 204; deactivate called', async () => {
  fakeStudios.calls = [];
  const cookie = await loginCookie(['studio:update']);
  const { res, text } = await request('/studios/studio-1', { method: 'DELETE', cookie });
  assert.equal(res.status, 204);
  assert.equal(text, '');
  const deactivate = fakeStudios.calls.find((c) => c[0] === 'deactivate');
  assert.ok(deactivate, 'deactivate called');
  assert.equal(deactivate[1], 'studio-1');
  console.log('A5-10 PASS delete_studio=204 deactivate_called=true');
});

// --- Equipment ---------------------------------------------------------------

test('A5-11 POST /equipment without equipment:manage -> 403; with it -> 201; invalid (qty 0, rate -1) -> 400', async () => {
  const body = { name: 'Drum Set', totalQuantity: 1, rate: 75000 };
  // without permission
  fakeEquipment.calls = [];
  const noPerm = await request('/equipment', { method: 'POST', body, cookie: await loginCookie([]) });
  assert.equal(noPerm.res.status, 403);
  assert.equal(noPerm.json.error.code, 'FORBIDDEN');
  assertTraceId(noPerm.json);
  assert.equal(fakeEquipment.called('create'), false);

  // without cookie
  const noCookie = await request('/equipment', { method: 'POST', body });
  assert.equal(noCookie.res.status, 401);

  // with permission
  fakeEquipment.calls = [];
  const ok = await request('/equipment', { method: 'POST', body, cookie: await loginCookie(['equipment:manage']) });
  assert.equal(ok.res.status, 201);
  const input = fakeEquipment.calls.find((c) => c[0] === 'create')[1];
  assert.equal(typeof input.rate, 'bigint');
  assert.equal(input.rate.toString(), '75000');

  // invalid qty 0
  const qty0 = await request('/equipment', { method: 'POST', body: { ...body, totalQuantity: 0 }, cookie: await loginCookie(['equipment:manage']) });
  assert.equal(qty0.res.status, 400);
  assert.equal(qty0.json.error.code, 'INVALID_REQUEST');
  assertTraceId(qty0.json);
  // invalid rate -1
  const negRate = await request('/equipment', { method: 'POST', body: { ...body, rate: -1 }, cookie: await loginCookie(['equipment:manage']) });
  assert.equal(negRate.res.status, 400);
  console.log('A5-11 PASS equipment_perm=403 create=201 qty0=400 rate-1=400');
});

test('A5-11b GET /equipment anonymous active-only; ?status=all requires equipment:read', async () => {
  fakeEquipment.calls = [];
  const anon = await request('/equipment');
  assert.equal(anon.res.status, 200);
  assert.equal(fakeEquipment.called('listActive'), true);
  const anonAll = await request('/equipment?status=all');
  assert.equal(anonAll.res.status, 401);
  const ok = await request('/equipment?status=all', { cookie: await loginCookie(['equipment:read']) });
  assert.equal(ok.res.status, 200);
  assert.equal(fakeEquipment.called('listAll'), true);
  console.log('A5-11b PASS equipment_active_only=true status_all_guarded=true');
});

test('A5-12 DELETE /equipment/:id -> 204 (hard delete; equipment:manage)', async () => {
  fakeEquipment.calls = [];
  const cookie = await loginCookie(['equipment:manage']);
  const { res, text } = await request('/equipment/equip-1', { method: 'DELETE', cookie });
  assert.equal(res.status, 204);
  assert.equal(text, '');
  assert.equal(fakeEquipment.called('remove'), true);
  console.log('A5-12 PASS delete_equipment=204');
});

test('A5-13 mutating request with mismatched Origin -> 403 CSRF_ORIGIN_REJECTED', async () => {
  const cookie = await loginCookie(['studio:create', 'equipment:manage', 'studio:update']);
  const studio = await request('/studios', { method: 'POST', body: VALID_STUDIO, cookie, origin: 'http://evil.example' });
  assert.equal(studio.res.status, 403);
  assert.equal(studio.json.error.code, 'CSRF_ORIGIN_REJECTED');
  assertTraceId(studio.json);
  const equipment = await request('/equipment', { method: 'POST', body: { name: 'X', totalQuantity: 1, rate: 1 }, cookie, origin: 'http://evil.example' });
  assert.equal(equipment.res.status, 403);
  assert.equal(equipment.json.error.code, 'CSRF_ORIGIN_REJECTED');
  assertTraceId(equipment.json);
  console.log('A5-13 PASS csrf_origin_mismatch=403');
});

// H8 H2: public detail 404 for non-ACTIVE (anonymous); active 200.
test('A5-H8-01 GET /studios/:id anonymous: active 200, inactive 404', async () => {
  fakeStudios.studio = STUDIO_VIEW;
  const ok = await request(`/studios/${STUDIO_VIEW.id}`);
  assert.equal(ok.res.status, 200);
  assert.equal(ok.json.status, 'ACTIVE');

  fakeStudios.studio = INACTIVE_STUDIO_VIEW;
  const inactive = await request(`/studios/${INACTIVE_STUDIO_VIEW.id}`);
  assert.equal(inactive.res.status, 404);
  assert.equal(inactive.json.error.code, 'NOT_FOUND');
  assertTraceId(inactive.json);

  // restore
  fakeStudios.studio = STUDIO_VIEW;
  console.log('A5-H8-01 PASS studio_detail_active=200 inactive_anonymous=404');
});

test('A5-H8-02 GET /equipment/:id anonymous: active 200, inactive 404', async () => {
  fakeEquipment.equipment = EQUIPMENT_VIEW;
  const ok = await request(`/equipment/${EQUIPMENT_VIEW.id}`);
  assert.equal(ok.res.status, 200);
  assert.equal(ok.json.status, 'ACTIVE');

  fakeEquipment.equipment = { ...EQUIPMENT_VIEW, id: 'equip-old', status: 'INACTIVE' };
  const inactive = await request('/equipment/equip-old');
  assert.equal(inactive.res.status, 404);
  assert.equal(inactive.json.error.code, 'NOT_FOUND');
  assertTraceId(inactive.json);

  fakeEquipment.equipment = EQUIPMENT_VIEW;
  console.log('A5-H8-02 PASS equipment_detail_active=200 inactive_anonymous=404');
});

// F1 (H8 follow-up): GET /studios/:id with ?status=all on a NON-ACTIVE record.
test('F1 GET /studios/:id ?status=all non-ACTIVE: anonymous 404; authorized 200; authorized-without-permission 404; active anonymous 200', async () => {
  fakeStudios.studio = INACTIVE_STUDIO_VIEW;
  const id = INACTIVE_STUDIO_VIEW.id;

  // anonymous inactive + status=all -> 404 (never 401/403; no disclosure)
  const anon = await request(`/studios/${id}?status=all`);
  assert.equal(anon.res.status, 404);
  assert.equal(anon.json.error.code, 'NOT_FOUND');
  assertTraceId(anon.json);

  // authorized inactive (valid session + studio:read) + status=all -> 200
  const authorized = await request(`/studios/${id}?status=all`, { cookie: await loginCookie(['studio:read']) });
  assert.equal(authorized.res.status, 200);
  assert.equal(authorized.json.status, 'INACTIVE');

  // authorized-without-permission inactive + status=all -> 404 (never 403)
  const noPerm = await request(`/studios/${id}?status=all`, { cookie: await loginCookie([]) });
  assert.equal(noPerm.res.status, 404);
  assert.equal(noPerm.json.error.code, 'NOT_FOUND');

  // session + permission but record missing -> 404
  fakeStudios.studio = null;
  const missing = await request(`/studios/${id}?status=all`, { cookie: await loginCookie(['studio:read']) });
  assert.equal(missing.res.status, 404);

  // anonymous active + status=all -> 200 public
  fakeStudios.studio = STUDIO_VIEW;
  const anonActive = await request(`/studios/${STUDIO_VIEW.id}?status=all`);
  assert.equal(anonActive.res.status, 200);
  assert.equal(anonActive.json.status, 'ACTIVE');

  console.log('F1 PASS studio status=all non-active 404/200 rules');
});

// F1 (H8 follow-up): GET /equipment/:id with ?status=all on a NON-ACTIVE record.
test('F1 GET /equipment/:id ?status=all non-ACTIVE: anonymous 404; authorized 200; authorized-without-permission 404; active anonymous 200', async () => {
  const inactive = { ...EQUIPMENT_VIEW, id: 'equip-old', status: 'INACTIVE' };
  fakeEquipment.equipment = inactive;

  // anonymous inactive + status=all -> 404
  const anon = await request(`/equipment/${inactive.id}?status=all`);
  assert.equal(anon.res.status, 404);
  assert.equal(anon.json.error.code, 'NOT_FOUND');
  assertTraceId(anon.json);

  // authorized inactive (valid session + equipment:read) + status=all -> 200
  const authorized = await request(`/equipment/${inactive.id}?status=all`, { cookie: await loginCookie(['equipment:read']) });
  assert.equal(authorized.res.status, 200);
  assert.equal(authorized.json.status, 'INACTIVE');

  // authorized-without-permission inactive + status=all -> 404
  const noPerm = await request(`/equipment/${inactive.id}?status=all`, { cookie: await loginCookie([]) });
  assert.equal(noPerm.res.status, 404);
  assert.equal(noPerm.json.error.code, 'NOT_FOUND');

  // session + permission but record missing -> 404
  fakeEquipment.equipment = null;
  const missing = await request(`/equipment/${inactive.id}?status=all`, { cookie: await loginCookie(['equipment:read']) });
  assert.equal(missing.res.status, 404);

  // anonymous active + status=all -> 200 public
  fakeEquipment.equipment = EQUIPMENT_VIEW;
  const anonActive = await request(`/equipment/${EQUIPMENT_VIEW.id}?status=all`);
  assert.equal(anonActive.res.status, 200);
  assert.equal(anonActive.json.status, 'ACTIVE');

  console.log('F1 PASS equipment status=all non-active 404/200 rules');
});

// F1 round-2: only auth failures (401/403) map to 404; unexpected DB/runtime
// errors from requireStatusAllAccess must propagate -> 500, NOT become 404.
test('F1 non-ACTIVE ?status=all: unexpected error from permission check -> 500, not 404', async () => {
  const inactiveStudio = INACTIVE_STUDIO_VIEW;
  fakeStudios.studio = inactiveStudio;
  const cookie = await loginCookie(['studio:read']);
  const orig = fakeRbac.hasPermission;
  fakeRbac.hasPermission = async () => { throw new Error('boom: database unavailable'); };
  try {
    const r = await request(`/studios/${inactiveStudio.id}?status=all`, { cookie });
    assert.equal(r.res.status, 500, r.text);
    assert.notEqual(r.res.status, 404);
    assert.equal(r.json.error.code, 'INTERNAL_ERROR');
    assertTraceId(r.json);
  } finally {
    delete fakeRbac.hasPermission;
    assert.equal(fakeRbac.hasPermission, orig);
    fakeStudios.studio = STUDIO_VIEW;
  }
  console.log('F1 PASS unexpected error -> 500 not 404');
});

// A10 (MVP H7): uniform error envelope -> non-empty string traceId.
function assertTraceId(json) {
  assert.ok(json && typeof json === 'object' && json.error, 'error body present');
  assert.equal(typeof json.error.traceId, 'string', 'error.traceId is a string');
  assert.ok(json.error.traceId.length > 0, 'error.traceId non-empty');
}
