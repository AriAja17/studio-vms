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

function responseHasExample(response) {
  if (!response || typeof response !== 'object') return false;
  if ('example' in response) return true;
  const content = response.content;
  if (!content || typeof content !== 'object') return false;
  for (const media of Object.values(content)) {
    if (media && typeof media === 'object' && 'example' in media) return true;
    if (media && typeof media === 'object' && media.examples) return true;
  }
  return false;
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
  // H8: examples for every path (at least one response example per operation).
  for (const [path, entry] of Object.entries(openApiV0.paths)) {
    const operations = METHODS.filter((m) => entry[m]);
    for (const method of operations) {
      const responses = Object.values(entry[method].responses ?? {});
      assert.ok(responses.some(responseHasExample), `${method.toUpperCase()} ${path} has no example`);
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
