// A6 (MVP H3): OpenAPI v0 tests.
// Run after `npm run build`: node --test apps/api/test/a6-openapi.test.mjs
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { NestFactory } = require('@nestjs/core');
const { Module } = require('@nestjs/common');
const { OpenApiController } = require('../dist/openapi/openapi.controller.js');
const { openApiV0 } = require('../dist/openapi/openapi-v0.js');
const { HttpErrorFilter } = require('../dist/common/http-error.filter.js');

const REQUIRED_PATHS = {
  '/auth/register': ['post'],
  '/auth/verify-email': ['post'],
  '/auth/verify-email/resend': ['post'],
  '/auth/password/forgot': ['post'],
  '/auth/password/reset': ['post'],
  '/auth/login': ['post'],
  '/auth/logout': ['post'],
  '/auth/me': ['get'],
  '/studios': ['get', 'post'],
  '/studios/{id}': ['get', 'patch', 'delete'],
  '/studios/{id}/availability': ['get'],
  '/quotes': ['post'],
  '/equipment': ['get', 'post'],
  '/equipment/{id}': ['get', 'patch', 'delete'],
  '/orders': ['post'],
  '/orders/{id}': ['get'],
  '/orders/{id}/payments/initiate': ['post'],
  '/webhooks/payments': ['post'],
  '/me/bookings': ['get'],
  '/bookings': ['get'],
  '/bookings/{id}': ['get'],
  '/bookings/{id}/cancel': ['post'],
  '/bookings/{id}/status': ['patch'],
  '/studio-blocks': ['get', 'post'],
  '/studio-blocks/{id}': ['delete'],
  '/equipment-blocks': ['get', 'post'],
  '/equipment-blocks/{id}': ['delete'],
  '/assisted/orders': ['post'],
  '/rbac/roles': ['get'],
  '/docs': ['get'],
  '/docs/openapi.json': ['get'],
};

// Schemas required by A10 (MVP H7) final OpenAPI v0.
const REQUIRED_SCHEMAS = [
  'ErrorEnvelope',
  'OrderResponse',
  'QuoteResponse',
  'AvailabilityResponse',
  'BookingView',
  'PaymentInitiateResponse',
];

const METHODS = ['get', 'post', 'patch', 'delete', 'put'];

let app;
let baseUrl;

before(async () => {
  class TestAppModule {}
  Module({ controllers: [OpenApiController], providers: [] })(TestAppModule);
  app = await NestFactory.create(TestAppModule, { logger: false });
  app.useGlobalFilters(new HttpErrorFilter());
  await app.listen(0, '127.0.0.1');
  baseUrl = await app.getUrl();
});

after(async () => {
  if (app) await app.close();
});

// F2 (H8 follow-up): a response is only satisfied by a REAL example value,
// not merely `'example' in response`. `example: null` / `example: undefined`,
// empty object `{}`, empty array `[]`, `examples: {}`, or `examples` with
// empty/invalid values does NOT count. Checks response-level `example` and
// media-type `example` / `examples`.
function isRealExample(value) {
  // Real example object; NOT null/undefined; NOT empty object `{}`.
  if (value === null || value === undefined) return false;
  if (Array.isArray(value)) return value.length > 0; // NOT empty array `[]`
  if (typeof value === 'object') return Object.keys(value).length > 0; // NOT empty object `{}`
  // Non-JSON bodies (e.g. text/html) may use a non-empty string example.
  if (typeof value === 'string' && value.length > 0) return true;
  return false;
}

// F2: an OpenAPI `examples` map VALUE must itself be a real example.
// Example Object form `{ value: <real> }`, `{ externalValue: <url> }`, `{ $ref }`,
// or a raw non-empty example value; `{}` / `{ value: null }` / null /
// `{ summary }`-only entries do NOT count.
function isRealExamplesMapValue(value) {
  if (!isRealExample(value)) return false;
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const hasExampleKey = ('value' in value) || ('externalValue' in value) || ('$ref' in value);
    if (hasExampleKey) {
      if (isRealExample(value.value)) return true;
      if (typeof value.externalValue === 'string' && value.externalValue.length > 0) return true;
      if (typeof value.$ref === 'string' && value.$ref.length > 0) return true;
      return false; // e.g. `{ value: null }` / `{ value: {} }` with no other real payload
    }
    // An Example Object without any `value`/`externalValue`/`$ref` carries no example.
    // ...but a raw non-empty example object in the map is accepted.
    return !('summary' in value) && !('description' in value) ? true : false;
  }
  return true; // raw non-empty scalar/array example value in the map
}

function responseHasExample(response) {
  if (!response || typeof response !== 'object') return false;
  // response-level `example` (must be a real value, not null) ...
  if (isRealExample(response.example)) return true;
  const content = response.content;
  if (!content || typeof content !== 'object') return false;
  for (const media of Object.values(content)) {
    if (!media || typeof media !== 'object') continue;
    // ... or media-type `example` (must be a real value, not null) ...
    if (isRealExample(media.example)) return true;
    // ... or a non-empty OpenAPI `examples` map whose VALUES are real examples
    // (empty `{}` / `[]` entries or `{ value: null }` do not satisfy it).
    if (media.examples && typeof media.examples === 'object' && !Array.isArray(media.examples)) {
      const entries = Object.values(media.examples);
      if (entries.length > 0 && entries.every(isRealExamplesMapValue)) return true;
    }
  }
  return false;
}

// F2 exemption: responses with NO BODY are exempt from requiring an example.
// A 204 No Content response has `response.content === undefined` (no body to
// illustrate); documented here explicitly instead of silently skipping.
function responseIsNoContent(status, response) {
  if (status === '204') return true; // 204 No Content
  return !!response && typeof response === 'object' && response.content === undefined;
}

test('A6-OPENAPI-01 document has openapi 3.0.x, info.title, ErrorEnvelope schema', () => {
  assert.equal(typeof openApiV0.openapi, 'string');
  assert.ok(openApiV0.openapi.startsWith('3.0'), `openapi=${openApiV0.openapi}`);
  assert.equal(openApiV0.info.title, 'Studio VMS API');
  assert.equal(openApiV0.info.version, '0.3.0');
  assert.ok(Array.isArray(openApiV0.servers) && openApiV0.servers[0].url === '/');
  assert.ok(openApiV0.components.schemas.ErrorEnvelope, 'components.schemas.ErrorEnvelope present');
  const env = openApiV0.components.schemas.ErrorEnvelope;
  assert.ok(env.properties.error.properties.code, 'error.code');
  assert.ok(env.properties.error.properties.message, 'error.message');
  assert.ok(env.properties.error.properties.traceId, 'error.traceId');
  assert.ok((env.properties.error.required ?? []).includes('traceId'), 'error.traceId required');
  // A10 (MVP H7): required schemas.
  for (const schema of REQUIRED_SCHEMAS) {
    assert.ok(openApiV0.components.schemas[schema], `components.schemas.${schema} present`);
  }
  console.log('A6-OPENAPI-01 PASS openapi3_info_title=true error_envelope=true traceId=true schemas=true');
});

test('A6-OPENAPI-02 all required paths present with expected methods', () => {
  for (const [path, methods] of Object.entries(REQUIRED_PATHS)) {
    const entry = openApiV0.paths[path];
    assert.ok(entry, `missing path ${path}`);
    for (const method of methods) assert.ok(entry[method], `missing ${method.toUpperCase()} ${path}`);
  }
  console.log(`A6-OPENAPI-02 PASS paths=${Object.keys(REQUIRED_PATHS).length}`);
});

test('A6-OPENAPI-03 every path has at least one response; availability + quotes have examples', () => {
  for (const [path, entry] of Object.entries(openApiV0.paths)) {
    const operations = METHODS.filter((m) => entry[m]);
    assert.ok(operations.length > 0, `path ${path} has no operations`);
    for (const method of operations) {
      const responses = entry[method].responses;
      assert.ok(responses && Object.keys(responses).length > 0, `${method.toUpperCase()} ${path} has no responses`);
    }
  }
  // H8 (WF-27): short frontend description section.
  assert.equal(typeof openApiV0.info.description, 'string');
  assert.ok(openApiV0.info.description.length > 0, 'info.description present');
  assert.ok(openApiV0.info.description.includes('Frontend'), 'description targets Frontend');
  // H8 + F2 (H8 follow-up): a REAL example object for EVERY response that has
  // a body (2xx with `content` AND 4xx), not just one per operation. Responses
  // with no body are exempt: documented no-content check
  // `response.content === undefined` (e.g. 204 No Content such as /auth/logout).
  for (const [path, entry] of Object.entries(openApiV0.paths)) {
    const operations = METHODS.filter((m) => entry[m]);
    for (const method of operations) {
      for (const [status, response] of Object.entries(entry[method].responses ?? {})) {
        // F2 exemption: no-content responses (`response.content === undefined`, 204) need no example.
        if (responseIsNoContent(status, response)) continue;
        assert.ok(
          responseHasExample(response),
          `${method.toUpperCase()} ${path} ${status} has a body but no real example object`,
        );
      }
    }
  }
  // availability GET example
  const availOk = openApiV0.paths['/studios/{id}/availability'].get.responses['200'];
  assert.ok(responseHasExample(availOk), 'availability 200 example');
  // quotes POST example
  const quoteOk = openApiV0.paths['/quotes'].post.responses['200'];
  assert.ok(responseHasExample(quoteOk), 'quotes 200 example');
  console.log('A6-OPENAPI-03 PASS every_path_response=true examples=true');
});

test('A6-OPENAPI-04 GET /docs -> 200 text/html containing /docs/openapi.json (+ noscript + swagger UI)', async () => {
  const res = await fetch(`${baseUrl}/docs`);
  assert.equal(res.status, 200);
  const contentType = res.headers.get('content-type') ?? '';
  assert.ok(contentType.includes('text/html'), `content-type=${contentType}`);
  const html = await res.text();
  assert.ok(html.includes('/docs/openapi.json'), 'links to /docs/openapi.json');
  assert.ok(html.includes('swagger-ui-dist@5'), 'swagger UI 5 from unpkg');
  assert.ok(html.includes('swagger-ui.css') && html.includes('swagger-ui-bundle.js'));
  assert.ok(html.includes('<noscript>'), 'noscript note');
  assert.ok(/<title>[^<]+<\/title>/.test(html), 'has title');
  console.log('A6-OPENAPI-04 PASS docs_html=200 swagger_ui=true noscript=true');
});

test('A6-OPENAPI-05 GET /docs/openapi.json -> 200 JSON equals exported document', async () => {
  const res = await fetch(`${baseUrl}/docs/openapi.json`);
  assert.equal(res.status, 200);
  const json = await res.json();
  assert.deepEqual(json, JSON.parse(JSON.stringify(openApiV0)));
  assert.equal(json.openapi, '3.0.3');
  console.log('A6-OPENAPI-05 PASS openapi_json_equals_exported=true');
});
