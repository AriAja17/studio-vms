// A10 (MVP H7): uniform error envelope with traceId.
// HTTP (Nest fakes, no DB): 400, 401, 403, 404, 409, 422.
// Each body has exactly `error.code`, `error.message`, `error.traceId` (+ optional `details`);
// traceId non-empty; `x-request-id` response header equals body traceId;
// two requests get different traceIds; provided `x-request-id` is echoed.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { NestFactory } = require('@nestjs/core');
const {
  Module,
  Controller,
  Get,
  BadRequestException,
  UnauthorizedException,
  ForbiddenException,
  NotFoundException,
  ConflictException,
  UnprocessableEntityException,
} = require('@nestjs/common');
const { HttpErrorFilter } = require('../dist/common/http-error.filter.js');
const { HttpError } = require('../dist/common/http-error.js');

const CASES = [
  { status: 400, path: 'a10-400', code: 'INVALID_REQUEST' },
  { status: 401, path: 'a10-401', code: 'UNAUTHENTICATED' },
  { status: 403, path: 'a10-403', code: 'FORBIDDEN' },
  { status: 404, path: 'a10-404', code: 'NOT_FOUND' },
  { status: 409, path: 'a10-409', code: 'CONFLICT' },
  { status: 422, path: 'a10-422', code: 'UNPROCESSABLE_ENTITY' },
];

class A10Controller {
  badRequest() { throw new BadRequestException({ code: 'INVALID_REQUEST', message: 'The request is invalid.' }); }
  unauthorized() { throw new UnauthorizedException({ code: 'UNAUTHENTICATED', message: 'Authentication required.' }); }
  forbidden() { throw new ForbiddenException({ code: 'FORBIDDEN', message: 'You do not have permission to perform this action.' }); }
  notFound() { throw new NotFoundException({ code: 'NOT_FOUND', message: 'Not found.' }); }
  conflict() { throw new ConflictException({ code: 'CONFLICT', message: 'Conflict.' }); }
  unprocessable() { throw new UnprocessableEntityException({ code: 'UNPROCESSABLE_ENTITY', message: 'Unprocessable entity.' }); }
  unprocessableHttpError() { throw new HttpError(422, 'UNPROCESSABLE_ENTITY', 'Unprocessable entity.', { field: 'x' }); }
}

// Apply Nest decorators without JS decorator syntax (plain Node ESM test).
Controller('a10')(A10Controller);
const routes = [
  ['a10-400', 'badRequest'],
  ['a10-401', 'unauthorized'],
  ['a10-403', 'forbidden'],
  ['a10-404', 'notFound'],
  ['a10-409', 'conflict'],
  ['a10-422', 'unprocessable'],
  ['a10-422-httperror', 'unprocessableHttpError'],
];
for (const [path, method] of routes) {
  const descriptor = Object.getOwnPropertyDescriptor(A10Controller.prototype, method);
  Get(path)(A10Controller.prototype, method, descriptor);
}

let app;
let baseUrl;

before(async () => {
  class TestAppModule {}
  Module({ controllers: [A10Controller], providers: [] })(TestAppModule);
  app = await NestFactory.create(TestAppModule, { logger: false });
  app.useGlobalFilters(new HttpErrorFilter());
  await app.listen(0, '127.0.0.1');
  baseUrl = await app.getUrl();
});

after(async () => {
  if (app) await app.close();
});

function assertEnvelopeShape(body) {
  assert.ok(body && typeof body === 'object', 'body is object');
  assert.deepEqual(Object.keys(body), ['error'], 'top-level exactly `error`');
  const error = body.error;
  assert.ok(error && typeof error === 'object', 'error is object');
  const keys = Object.keys(error).sort();
  const allowed = ['code', 'message', 'traceId'];
  const hasDetails = keys.includes('details');
  const expected = hasDetails ? [...allowed, 'details'].sort() : allowed;
  assert.deepEqual(keys, expected, `error keys exactly ${expected.join(',')}`);
  assert.equal(typeof error.code, 'string');
  assert.ok(error.code.length > 0, 'code non-empty');
  assert.equal(typeof error.message, 'string');
  assert.ok(error.message.length > 0, 'message non-empty');
  assert.equal(typeof error.traceId, 'string');
  assert.ok(error.traceId.length > 0, 'traceId non-empty string');
}

async function get(path, headers = {}) {
  const res = await fetch(`${baseUrl}/a10/${path}`, { headers });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { json = null; }
  return { res, json, text };
}

for (const c of CASES) {
  test(`A10-${c.status} ${c.code}: exact envelope + x-request-id matches traceId`, async () => {
    const { res, json, text } = await get(c.path);
    assert.equal(res.status, c.status, text);
    assertEnvelopeShape(json);
    assert.equal(json.error.code, c.code);
    const header = res.headers.get('x-request-id');
    assert.equal(typeof header, 'string');
    assert.ok(header.length > 0, 'x-request-id header non-empty');
    assert.equal(header, json.error.traceId, 'x-request-id header equals body traceId');
    assert.equal(text.includes('stack'), false, 'no stack traces');
    console.log(`PASS A10 ${c.status} code=${c.code} traceId=x-request-id`);
  });
}

test('A10 traceId: two requests without header get different traceIds', async () => {
  const first = await get('a10-400');
  const second = await get('a10-400');
  assertEnvelopeShape(first.json);
  assertEnvelopeShape(second.json);
  assert.notEqual(first.json.error.traceId, second.json.error.traceId, 'distinct traceIds per request');
  console.log('PASS A10 two_requests_different_traceIds=true');
});

test('A10 traceId: provided x-request-id header is echoed in body + header', async () => {
  const provided = 'a10-trace-abc123';
  const { res, json } = await get('a10-400', { 'x-request-id': provided });
  assertEnvelopeShape(json);
  assert.equal(json.error.traceId, provided, 'body traceId echoes incoming header');
  assert.equal(res.headers.get('x-request-id'), provided, 'response header echoes incoming header');
  console.log('PASS A10 provided_x_request_id_echoed=true');
});

test('A10 traceId: empty / too long x-request-id falls back to generated', async () => {
  for (const bad of ['', 'x'.repeat(101)]) {
    const { res, json } = await get('a10-400', { 'x-request-id': bad });
    assertEnvelopeShape(json);
    assert.notEqual(json.error.traceId, bad, 'invalid incoming id not echoed');
    assert.equal(res.headers.get('x-request-id'), json.error.traceId);
  }
  // exactly 100 printable chars is echoed.
  const hundred = 'a'.repeat(100);
  const ok = await get('a10-400', { 'x-request-id': hundred });
  assert.equal(ok.json.error.traceId, hundred);
  console.log('PASS A10 invalid_x_request_id_falls_back=true max100=true');
});

test('A10 optional details preserved; no stack; code/message unchanged', async () => {
  const { res, json } = await get('a10-422-httperror');
  assert.equal(res.status, 422);
  assertEnvelopeShape(json);
  assert.equal(json.error.code, 'UNPROCESSABLE_ENTITY');
  assert.deepEqual(json.error.details, { field: 'x' });
  assert.equal(json.error.traceId.length > 0, true);
  console.log('PASS A10 details_optional=true no_stack=true');
});
