// A11 (MVP follow-up): CORS allowlist + multi-origin CSRF OriginGuard.
// No database required. Run after `npm run build`:
//   node --test apps/api/test/a11-cors-origin.test.mjs
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { NestFactory } = require('@nestjs/core');
const { Module } = require('@nestjs/common');
const { parseOrigins } = require('../dist/common/origins.js');
const { OriginGuard } = require('../dist/auth/origin.guard.js');

// Same options as apps/api/src/main.ts `app.enableCors(...)`.
const CORS_OPTIONS = {
  credentials: true,
  methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['content-type', 'idempotency-key', 'x-signature', 'x-request-id'],
  maxAge: 600,
};

const DEFAULT_ORIGINS = ['http://localhost:3000', 'http://localhost:3001'];

// --- 1. Unit: parseOrigins -------------------------------------------------

test('A11-01 parseOrigins: undefined -> default list', () => {
  assert.deepEqual(parseOrigins(undefined), DEFAULT_ORIGINS);
  // a fresh copy, not shared mutable state
  const list = parseOrigins(undefined);
  list.push('http://mutant.test');
  assert.deepEqual(parseOrigins(undefined), DEFAULT_ORIGINS);
  console.log('A11-01 PASS parseOrigins_undefined_default=true');
});

test("A11-02 parseOrigins: ' http://a.test , ,http://b.test ' -> trimmed, empty dropped", () => {
  assert.deepEqual(parseOrigins(' http://a.test , ,http://b.test '), [
    'http://a.test',
    'http://b.test',
  ]);
  console.log('A11-02 PASS parseOrigins_trim_empty_dropped=true');
});

// --- 2/3. CORS preflight ---------------------------------------------------

let corsApp;
let corsUrl;

before(async () => {
  class TestAppModule {}
  Module({ controllers: [], providers: [] })(TestAppModule);
  corsApp = await NestFactory.create(TestAppModule, { logger: false });
  // same helper + options as main.ts
  corsApp.enableCors({ origin: parseOrigins(undefined), ...CORS_OPTIONS });
  await corsApp.listen(0, '127.0.0.1');
  corsUrl = await corsApp.getUrl();
});

after(async () => {
  if (corsApp) await corsApp.close();
});

test('A11-03 CORS preflight listed origin http://localhost:3001 -> allow-origin + credentials + method', async () => {
  const res = await fetch(`${corsUrl}/anything`, {
    method: 'OPTIONS',
    headers: {
      Origin: 'http://localhost:3001',
      'Access-Control-Request-Method': 'POST',
    },
  });
  assert.equal(res.headers.get('access-control-allow-origin'), 'http://localhost:3001');
  assert.equal(res.headers.get('access-control-allow-credentials'), 'true');
  const methods = (res.headers.get('access-control-allow-methods') ?? '')
    .split(',')
    .map((m) => m.trim());
  assert.ok(methods.includes('POST'), `POST allowed, got ${methods.join('|')}`);
  // allowed headers advertised per options
  const allowedHeaders = (res.headers.get('access-control-allow-headers') ?? '')
    .split(',')
    .map((h) => h.trim().toLowerCase());
  for (const h of CORS_OPTIONS.allowedHeaders) {
    assert.ok(allowedHeaders.includes(h), `allowed header ${h}`);
  }
  assert.equal(res.headers.get('access-control-max-age'), '600');
  console.log('PASS A11-03 preflight_listed_origin=204 allow_origin=exact credentials=true method=POST');
});

test('A11-04 CORS preflight unlisted origin http://evil.test -> no allow-origin header', async () => {
  const res = await fetch(`${corsUrl}/anything`, {
    method: 'OPTIONS',
    headers: {
      Origin: 'http://evil.test',
      'Access-Control-Request-Method': 'POST',
    },
  });
  assert.equal(res.headers.get('access-control-allow-origin'), null);
  assert.notEqual(res.headers.get('access-control-allow-origin'), '*');
  console.log('PASS A11-04 preflight_unlisted_origin=no_allow_origin');
});

// --- 4/5. OriginGuard multi-origin ----------------------------------------

function ctx(method, headers = {}) {
  return { switchToHttp: () => ({ getRequest: () => ({ method, headers }) }) };
}

test('A11-05 OriginGuard accepts listed second origin from comma-separated APP_ORIGIN (restore env)', () => {
  const original = process.env.APP_ORIGIN;
  try {
    process.env.APP_ORIGIN = 'http://localhost:3000,http://localhost:3001';
    const guard = new OriginGuard();
    assert.equal(guard.canActivate(ctx('POST', { origin: 'http://localhost:3001' })), true);
    assert.equal(guard.canActivate(ctx('POST', { origin: 'http://localhost:3000' })), true);
    console.log('PASS A11-05 app_origin_multi accepts listed origins');
  } finally {
    if (original === undefined) delete process.env.APP_ORIGIN;
    else process.env.APP_ORIGIN = original;
  }
});

test('A11-06 OriginGuard rejects unlisted origin 403 CSRF_ORIGIN_REJECTED + allows missing Origin (restore env)', () => {
  const original = process.env.APP_ORIGIN;
  try {
    delete process.env.APP_ORIGIN; // default http://localhost:3000
    const guard = new OriginGuard();
    assert.throws(
      () => guard.canActivate(ctx('POST', { origin: 'http://evil.test' })),
      (err) =>
        err &&
        typeof err.getStatus === 'function' &&
        err.getStatus() === 403 &&
        err.getResponse()?.code === 'CSRF_ORIGIN_REJECTED',
      'unlisted origin -> 403 CSRF_ORIGIN_REJECTED',
    );
    // no Origin header -> allowed
    assert.equal(guard.canActivate(ctx('POST', {})), true);
    assert.equal(guard.canActivate(ctx('POST', { origin: undefined })), true);
    console.log('PASS A11-06 unlisted=403 CSRF_ORIGIN_REJECTED missing_origin=allowed');
  } finally {
    if (original === undefined) delete process.env.APP_ORIGIN;
    else process.env.APP_ORIGIN = original;
  }
});
