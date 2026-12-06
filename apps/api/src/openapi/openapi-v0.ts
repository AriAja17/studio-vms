// A6 (MVP H3) + A10 (MVP H7) + H8 (WF-27): OpenAPI 3.0.3 hand-written document (no dependency).
// Final MVP v0 (version 0.3.0). Served at GET /docs/openapi.json; Swagger UI at GET /docs.
// Uniform error envelope: `{ error: { code, message, traceId, details? } }` (ErrorEnvelope, traceId required).
const errorEnvelope = {
  type: 'object',
  required: ['error'],
  properties: {
    error: {
      type: 'object',
      required: ['code', 'message', 'traceId'],
      properties: {
        code: { type: 'string', example: 'INVALID_REQUEST' },
        message: { type: 'string', example: 'The request is invalid.' },
        traceId: {
          type: 'string',
          example: '01931e5a-7b2c-7c9d-8f1a-2b3c4d5e6f70',
          description: 'Request correlation id; echoed on `x-request-id` response header. Incoming `x-request-id` (non-empty printable, max 100 chars) is used when present.',
        },
        details: { type: 'object', additionalProperties: true, nullable: true, description: 'Optional safe caller-facing details.' },
      },
    },
  },
} as const;

function errorResponse(description: string, code: string, message: string) {
  return {
    description,
    content: {
      'application/json': {
        schema: { $ref: '#/components/schemas/ErrorEnvelope' },
        example: { error: { code, message, traceId: '01931e5a-7b2c-7c9d-8f1a-2b3c4d5e6f70' } },
      },
    },
  };
}

const UUID = '11111111-1111-1111-1111-111111111111';
const UUID2 = '22222222-2222-2222-2222-222222222222';
const UUID3 = '33333333-3333-3333-3333-333333333333';
const ISO = '2026-12-07T02:00:00.000Z';
const ISO_END = '2026-12-07T04:00:00.000Z';

const moneyString = { type: 'string', description: 'BigInt integer as string (IDR); money is never a JSON number.' } as const;

const studioSchema = {
  type: 'object',
  properties: {
    id: { type: 'string', format: 'uuid' },
    name: { type: 'string' },
    description: { type: 'string', nullable: true },
    hourlyRate: { type: 'string', nullable: true, description: 'BigInt as string (IDR)' },
    status: { type: 'string', example: 'ACTIVE' },
    facilities: { type: 'string', nullable: true },
    startGranularityMinutes: { type: 'integer', example: 15 },
    operatingHours: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          dayOfWeek: { type: 'integer', minimum: 0, maximum: 6 },
          opensAt: { type: 'string', example: '09:00' },
          closesAt: { type: 'string', example: '22:00' },
        },
      },
    },
  },
} as const;

const equipmentSchema = {
  type: 'object',
  properties: {
    id: { type: 'string', format: 'uuid' },
    name: { type: 'string' },
    totalQuantity: { type: 'integer' },
    rentalPriceMethod: { type: 'string', nullable: true },
    rate: { type: 'string', nullable: true, description: 'BigInt as string (IDR)' },
    status: { type: 'string', example: 'ACTIVE' },
  },
} as const;

const availabilitySchema = {
  type: 'object',
  required: ['available', 'reasons', 'studioId', 'startsAt', 'endsAt', 'equipment'],
  properties: {
    available: { type: 'boolean' },
    reasons: {
      type: 'array',
      items: {
        type: 'string',
        enum: [
          'START_TOO_SOON',
          'INVALID_START_GRANULARITY',
          'OUTSIDE_OPERATING_HOURS',
          'STUDIO_CONFLICT',
          'STUDIO_BLOCKED',
          'EQUIPMENT_UNAVAILABLE',
        ],
      },
    },
    studioId: { type: 'string', format: 'uuid' },
    startsAt: { type: 'string', format: 'date-time' },
    endsAt: { type: 'string', format: 'date-time' },
    equipment: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          equipmentId: { type: 'string', format: 'uuid' },
          requested: { type: 'integer' },
          available: { type: 'integer' },
        },
      },
    },
  },
} as const;

const availabilityExample = {
  available: true,
  reasons: [],
  studioId: UUID,
  startsAt: ISO,
  endsAt: ISO_END,
  equipment: [],
} as const;

const quoteLineSchema = {
  type: 'object',
  properties: {
    lineType: { type: 'string', enum: ['STUDIO', 'EQUIPMENT'] },
    sourceId: { type: 'string', format: 'uuid' },
    description: { type: 'string' },
    quantity: { type: 'integer' },
    unitPrice: moneyString,
    lineAmount: moneyString,
  },
} as const;

const quoteSchema = {
  type: 'object',
  properties: {
    studioId: { type: 'string', format: 'uuid' },
    startsAt: { type: 'string', format: 'date-time' },
    endsAt: { type: 'string', format: 'date-time' },
    durationHours: { type: 'integer' },
    currency: { type: 'string', example: 'IDR' },
    studioSubtotal: moneyString,
    equipmentSubtotal: moneyString,
    total: moneyString,
    dpAmount: moneyString,
    available: { type: 'boolean' },
    reasons: { type: 'array', items: { type: 'string' } },
    lines: { type: 'array', items: quoteLineSchema },
  },
} as const;

const quoteExample = {
  studioId: UUID,
  startsAt: ISO,
  endsAt: ISO_END,
  durationHours: 2,
  currency: 'IDR',
  studioSubtotal: '300000',
  equipmentSubtotal: '50000',
  total: '350000',
  dpAmount: '50000',
  available: true,
  reasons: [],
  lines: [
    {
      lineType: 'STUDIO',
      sourceId: UUID,
      description: 'Studio Melodi',
      quantity: 2,
      unitPrice: '150000',
      lineAmount: '300000',
    },
    {
      lineType: 'EQUIPMENT',
      sourceId: UUID2,
      description: 'Microphone Shure SM58',
      quantity: 1,
      unitPrice: '25000',
      lineAmount: '50000',
    },
  ],
} as const;

const orderLineSchema = {
  type: 'object',
  properties: {
    lineType: { type: 'string', enum: ['STUDIO', 'EQUIPMENT'] },
    sourceId: { type: 'string', format: 'uuid', nullable: true },
    description: { type: 'string', nullable: true },
    quantity: { type: 'integer' },
    unitPrice: moneyString,
    lineAmount: moneyString,
  },
} as const;

const orderResponseSchema = {
  type: 'object',
  required: ['orderId', 'childBookingId', 'status', 'submittedAt', 'dpDeadlineAt', 'currency', 'totalAmount', 'dpAmount', 'lines'],
  properties: {
    orderId: { type: 'string', format: 'uuid' },
    childBookingId: { type: 'string', format: 'uuid' },
    status: { type: 'string', example: 'PENDING_PAYMENT' },
    submittedAt: { type: 'string', format: 'date-time' },
    dpDeadlineAt: { type: 'string', format: 'date-time' },
    currency: { type: 'string', example: 'IDR' },
    totalAmount: moneyString,
    dpAmount: moneyString,
    lines: { type: 'array', items: orderLineSchema },
  },
} as const;

const orderResponseExample = {
  orderId: UUID,
  childBookingId: UUID2,
  status: 'PENDING_PAYMENT',
  submittedAt: ISO,
  dpDeadlineAt: '2026-12-07T02:30:00.000Z',
  currency: 'IDR',
  totalAmount: '300000',
  dpAmount: '50000',
  lines: [
    {
      lineType: 'STUDIO',
      sourceId: UUID3,
      description: 'Studio Melodi',
      quantity: 2,
      unitPrice: '150000',
      lineAmount: '300000',
    },
  ],
} as const;

const bookingViewSchema = {
  type: 'object',
  required: ['bookingId', 'orderId', 'orderStatus', 'studioId', 'studioName', 'startsAt', 'endsAt', 'durationHours', 'status', 'totalAmount', 'dpAmount', 'cancelledAt', 'cancelNote'],
  properties: {
    bookingId: { type: 'string', format: 'uuid' },
    orderId: { type: 'string', format: 'uuid' },
    orderStatus: { type: 'string', example: 'CONFIRMED' },
    studioId: { type: 'string', format: 'uuid' },
    studioName: { type: 'string' },
    startsAt: { type: 'string', format: 'date-time' },
    endsAt: { type: 'string', format: 'date-time' },
    durationHours: { type: 'string', nullable: true, description: 'Decimal as string; null when unknown.' },
    status: { type: 'string', enum: ['PENDING_PAYMENT', 'CONFIRMED', 'CHECKED_IN', 'COMPLETED', 'CANCELLED', 'EXPIRED'] },
    totalAmount: moneyString,
    dpAmount: moneyString,
    cancelledAt: { type: 'string', format: 'date-time', nullable: true },
    cancelNote: { type: 'string', nullable: true },
  },
} as const;

const bookingViewExample = {
  bookingId: UUID2,
  orderId: UUID,
  orderStatus: 'CONFIRMED',
  studioId: UUID3,
  studioName: 'Studio Melodi',
  startsAt: '2026-12-07T03:00:00.000Z',
  endsAt: '2026-12-07T05:00:00.000Z',
  durationHours: '2',
  status: 'CONFIRMED',
  totalAmount: '300000',
  dpAmount: '50000',
  cancelledAt: null,
  cancelNote: null,
} as const;

const paymentInitiateResponseSchema = {
  type: 'object',
  required: ['paymentId', 'providerRef', 'checkoutUrl', 'amount', 'expiresAt', 'dpDeadlineAt'],
  properties: {
    paymentId: { type: 'string', format: 'uuid' },
    providerRef: { type: 'string' },
    checkoutUrl: { type: 'string', format: 'uri' },
    amount: moneyString,
    expiresAt: { type: 'string', format: 'date-time' },
    dpDeadlineAt: { type: 'string', format: 'date-time' },
  },
} as const;

const paymentInitiateResponseExample = {
  paymentId: UUID2,
  providerRef: 'sim_33333333-3333-3333-3333-333333333333',
  checkoutUrl: 'https://sim.payments.local/checkout/sim_33333333-3333-3333-3333-333333333333',
  amount: '50000',
  expiresAt: '2026-12-07T02:30:00.000Z',
  dpDeadlineAt: '2026-12-07T02:30:00.000Z',
} as const;

const studioExample = {
  id: UUID,
  name: 'Studio Melodi',
  description: null,
  hourlyRate: '150000',
  status: 'ACTIVE',
  facilities: 'AC, Sound System, Keyboard',
  startGranularityMinutes: 15,
  operatingHours: [{ dayOfWeek: 1, opensAt: '09:00', closesAt: '21:00' }],
} as const;

const equipmentExample = {
  id: UUID2,
  name: 'Microphone Shure SM58',
  totalQuantity: 4,
  rentalPriceMethod: null,
  rate: '25000',
  status: 'ACTIVE',
} as const;

const notFound = errorResponse('Not found.', 'NOT_FOUND', 'Not found.');
const invalidRequest = errorResponse('Invalid request.', 'INVALID_REQUEST', 'The request is invalid.');
const unauthenticated = errorResponse('Authentication required.', 'UNAUTHENTICATED', 'Authentication required.');
const forbidden = errorResponse('Permission denied.', 'FORBIDDEN', 'You do not have permission to perform this action.');
const conflict = errorResponse('Conflict.', 'CONFLICT', 'Conflict.');
const unprocessable = errorResponse('Unprocessable.', 'UNPROCESSABLE', 'The request could not be processed.');

const sessionCookie = {
  name: 'vms_session',
  in: 'cookie',
  required: false,
  schema: { type: 'string' },
  description: 'Server-side session cookie (HttpOnly).',
} as const;

const idParam = { name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } } as const;

const equipmentRequestItem = {
  type: 'object',
  required: ['equipmentId', 'quantity'],
  properties: { equipmentId: { type: 'string', format: 'uuid' }, quantity: { type: 'integer', minimum: 1 } },
} as const;

const ACCEPTED_GENERIC_EXAMPLE = 'If the account exists, instructions will be sent to the provided email address.';

const studioBlockSchema = {
  type: 'object',
  properties: {
    id: { type: 'string', format: 'uuid' },
    studioId: { type: 'string', format: 'uuid' },
    startsAt: { type: 'string', format: 'date-time' },
    endsAt: { type: 'string', format: 'date-time' },
    reason: { type: 'string', nullable: true },
    createdBy: { type: 'string', format: 'uuid', nullable: true },
    createdAt: { type: 'string', format: 'date-time' },
  },
} as const;

const studioBlockCreateSchema = {
  type: 'object',
  required: ['studioId', 'startsAt', 'endsAt'],
  properties: {
    studioId: { type: 'string', format: 'uuid' },
    startsAt: { type: 'string', format: 'date-time' },
    endsAt: { type: 'string', format: 'date-time' },
    reason: { type: 'string' },
  },
} as const;

const studioBlockExample = { id: UUID, studioId: UUID2, startsAt: ISO, endsAt: ISO_END, reason: 'setup', createdBy: UUID3, createdAt: ISO } as const;
const studioBlockCreateExample = { studioId: UUID2, startsAt: ISO, endsAt: ISO_END, reason: 'setup' } as const;

const equipmentBlockSchema = {
  type: 'object',
  properties: {
    id: { type: 'string', format: 'uuid' },
    equipmentId: { type: 'string', format: 'uuid' },
    quantity: { type: 'integer', minimum: 1 },
    startsAt: { type: 'string', format: 'date-time' },
    endsAt: { type: 'string', format: 'date-time' },
    reason: { type: 'string', nullable: true },
    createdBy: { type: 'string', format: 'uuid', nullable: true },
    createdAt: { type: 'string', format: 'date-time' },
  },
} as const;

const equipmentBlockCreateSchema = {
  type: 'object',
  required: ['equipmentId', 'quantity', 'startsAt', 'endsAt'],
  properties: {
    equipmentId: { type: 'string', format: 'uuid' },
    quantity: { type: 'integer', minimum: 1 },
    startsAt: { type: 'string', format: 'date-time' },
    endsAt: { type: 'string', format: 'date-time' },
    reason: { type: 'string' },
  },
} as const;

const equipmentBlockExample = { id: UUID, equipmentId: UUID2, quantity: 1, startsAt: ISO, endsAt: ISO_END, reason: 'repair', createdBy: UUID3, createdAt: ISO } as const;
const equipmentBlockCreateExample = { equipmentId: UUID2, quantity: 1, startsAt: ISO, endsAt: ISO_END, reason: 'repair' } as const;

const FRONTEND_DESCRIPTION = `OpenAPI 0.3.0 final MVP v0 for Studio VMS (1 Order = 1 studio; DP fixed; simulated payment; uniform error envelope with traceId). Frontend handoff; money BigInt as string (IDR); session cookie \`vms_session\`.

Endpoints grouped by role:

**Public (no session):**
- auth: POST /auth/register, POST /auth/verify-email, POST /auth/verify-email/resend, POST /auth/login, POST /auth/logout, POST /auth/password/forgot, POST /auth/password/reset
- catalog reads: GET /studios, GET /studios/{id}, GET /equipment, GET /equipment/{id} (non-ACTIVE 404; ?status=all needs session+permission)
- availability + pricing: GET /studios/{id}/availability, POST /quotes
- payments: POST /webhooks/payments (HMAC-signed, no session)
- docs: GET /docs, GET /docs/openapi.json

**Customer (session; own data):**
- session: GET /auth/me
- orders: POST /orders (order:create; Idempotency-Key), GET /orders/{id}
- payments: POST /orders/{id}/payments/initiate (payment:initiate)
- bookings: GET /me/bookings, GET /bookings/{id}, POST /bookings/{id}/cancel

**Staff / Manager (session + permission):**
- catalog writes: POST/PATCH/DELETE /studios, POST/PATCH/DELETE /equipment (studio:create/studio:update, equipment:manage); ?status=all (studio:read/equipment:read)
- bookings operational: GET /bookings (booking:read-operational), GET /bookings/{id}, PATCH /bookings/{id}/status (booking:read-operational), POST /bookings/{id}/cancel (booking:cancel:manage)
- schedule blocks (Manager): POST /studio-blocks (studio:block:create); GET/DELETE /studio-blocks (studio:block:resolve); POST/GET/DELETE /equipment-blocks (equipment:block:manage)
- assisted booking: POST /assisted/orders (customer:lookup + booking:create:assisted; Idempotency-Key or server uuid)
- rbac: GET /rbac/roles (role:read)

**Super Admin:** RBAC/permissions management surface per RBAC spec (not expanded here).
`.trim();

export const openApiV0 = {
  openapi: '3.0.3',
  info: {
    title: 'Studio VMS API',
    version: '0.3.0',
    description: FRONTEND_DESCRIPTION,
  },
  servers: [{ url: '/' }],
  components: {
    schemas: {
      ErrorEnvelope: errorEnvelope,
      Studio: studioSchema,
      Equipment: equipmentSchema,
      AvailabilityResponse: availabilitySchema,
      QuoteResponse: quoteSchema,
      OrderResponse: orderResponseSchema,
      BookingView: bookingViewSchema,
      PaymentInitiateResponse: paymentInitiateResponseSchema,
    },
    securitySchemes: {
      sessionCookie: { type: 'apiKey', in: 'cookie', name: 'vms_session' },
    },
  },
  paths: {
    '/auth/register': {
      post: {
        tags: ['auth'],
        summary: 'Register a customer',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['fullName', 'email', 'password', 'phone'],
                properties: {
                  fullName: { type: 'string' },
                  email: { type: 'string', format: 'email' },
                  password: { type: 'string', format: 'password' },
                  phone: { type: 'string' },
                },
              },
              example: { fullName: 'Budi Santoso', email: 'budi@example.test', password: 'Demo1234!', phone: '+6281234567890' },
            },
          },
        },
        responses: {
          '202': {
            description: 'Accepted (identical for new and duplicate email).',
            content: {
              'application/json': {
                schema: { type: 'object', properties: { message: { type: 'string' } } },
                example: {
                  message:
                    'Your request has been received. If further action is available, instructions will be sent to the provided email address.',
                },
              },
            },
          },
          '400': invalidRequest,
        },
      },
    },
    '/auth/verify-email': {
      post: {
        tags: ['auth'],
        summary: 'Verify email with one-time token',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { type: 'object', required: ['token'], properties: { token: { type: 'string' } } },
              example: { token: 'one-time-token' },
            },
          },
        },
        responses: {
          '200': {
            description: 'Email verified.',
            content: { 'application/json': { schema: { type: 'object', properties: { verified: { type: 'boolean' } } }, example: { verified: true } } },
          },
          '400': { ...invalidRequest, description: 'Invalid token or invalid request.', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorEnvelope' }, example: { error: { code: 'INVALID_TOKEN', message: 'Verification token is invalid, expired, or already used.', traceId: '01931e5a-7b2c-7c9d-8f1a-2b3c4d5e6f70' } } } } },
        },
      },
    },
    '/auth/login': {
      post: {
        tags: ['auth'],
        summary: 'Login (sets vms_session cookie)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { type: 'object', required: ['email', 'password'], properties: { email: { type: 'string' }, password: { type: 'string' } } },
              example: { email: 'budi@example.test', password: 'Demo1234!' },
            },
          },
        },
        responses: {
          '200': {
            description: 'Logged in; session cookie set.',
            content: {
              'application/json': {
                schema: { type: 'object', properties: { user: { type: 'object' } } },
                example: { user: { id: UUID, fullName: 'Budi Santoso', email: 'budi@example.test', accountStatus: 'ACTIVE' } },
              },
            },
          },
          '400': invalidRequest,
          '401': { ...unauthenticated, description: 'Invalid credentials.', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorEnvelope' }, example: { error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password.', traceId: '01931e5a-7b2c-7c9d-8f1a-2b3c4d5e6f70' } } } } },
        },
      },
    },
    '/auth/logout': {
      post: {
        tags: ['auth'],
        summary: 'Logout (revoke session, clear cookie)',
        security: [{ sessionCookie: [] }],
        parameters: [sessionCookie],
        responses: {
          // F2 (H8 follow-up): 204 no-content response has no body; no example (and no `example: null`).
          '204': { description: 'Logged out.' },
        },
      },
    },
    '/auth/me': {
      get: {
        tags: ['auth'],
        summary: 'Current session user + permissions',
        security: [{ sessionCookie: [] }],
        parameters: [sessionCookie],
        responses: {
          '200': {
            description: 'Current user.',
            content: {
              'application/json': {
                schema: { type: 'object' },
                example: { id: UUID, fullName: 'Budi Santoso', email: 'budi@example.test', accountStatus: 'ACTIVE', permissions: ['availability:check', 'public:studio:read'] },
              },
            },
          },
          '401': unauthenticated,
        },
      },
    },
    '/studios': {
      get: {
        tags: ['studios'],
        summary: 'List studios (active only by default)',
        parameters: [
          { name: 'status', in: 'query', required: false, schema: { type: 'string', enum: ['all'] }, description: '`all` requires session + studio:read' },
          sessionCookie,
        ],
        responses: {
          '200': { description: 'Studio list.', content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/Studio' } }, example: [studioExample] } } },
          '401': unauthenticated,
          '403': forbidden,
        },
      },
      post: {
        tags: ['studios'],
        summary: 'Create studio (studio:create)',
        security: [{ sessionCookie: [] }],
        parameters: [sessionCookie],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/Studio' },
              example: { name: 'Studio Melodi', hourlyRate: '150000', status: 'ACTIVE', operatingHours: [{ dayOfWeek: 1, opensAt: '09:00', closesAt: '22:00' }], startGranularityMinutes: 15 },
            },
          },
        },
        responses: {
          '201': { description: 'Created.', content: { 'application/json': { schema: { $ref: '#/components/schemas/Studio' }, example: studioExample } } },
          '400': invalidRequest,
          '401': unauthenticated,
          '403': forbidden,
        },
      },
    },
    '/studios/{id}': {
      parameters: [idParam],
      get: {
        tags: ['studios'],
        summary: 'Get studio',
        description: 'Public; non-ACTIVE records return 404 for anonymous. `?status=all` requires session + studio:read.',
        parameters: [{ name: 'status', in: 'query', required: false, schema: { type: 'string', enum: ['all'] } }, sessionCookie],
        responses: {
          '200': { description: 'Studio.', content: { 'application/json': { schema: { $ref: '#/components/schemas/Studio' }, example: studioExample } } },
          '404': notFound,
        },
      },
      patch: {
        tags: ['studios'],
        summary: 'Update studio (studio:update)',
        security: [{ sessionCookie: [] }],
        parameters: [sessionCookie],
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/Studio' }, example: studioExample } } },
        responses: {
          '200': { description: 'Updated.', content: { 'application/json': { schema: { $ref: '#/components/schemas/Studio' }, example: studioExample } } },
          '400': invalidRequest,
          '401': unauthenticated,
          '403': forbidden,
          '404': notFound,
        },
      },
      delete: {
        tags: ['studios'],
        summary: 'Deactivate studio (studio:update; idempotent INACTIVE)',
        security: [{ sessionCookie: [] }],
        parameters: [sessionCookie],
        responses: {
          '204': { description: 'Deactivated.' },
          '401': unauthenticated,
          '403': forbidden,
        },
      },
    },
    '/studios/{id}/availability': {
      get: {
        tags: ['availability'],
        summary: 'Check studio availability (public)',
        parameters: [
          idParam,
          { name: 'startsAt', in: 'query', required: true, schema: { type: 'string', format: 'date-time' }, description: 'ISO-8601 datetime with offset or Z' },
          { name: 'durationHours', in: 'query', required: true, schema: { type: 'integer', minimum: 1, maximum: 24 } },
          { name: 'equipment', in: 'query', required: false, schema: { type: 'array', items: { type: 'string' } }, description: 'Repeated `<uuid>:<quantity>`.', explode: true },
        ],
        responses: {
          '200': {
            description: 'Availability result.',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/AvailabilityResponse' }, example: availabilityExample } },
          },
          '400': invalidRequest,
          '404': notFound,
        },
      },
    },
    '/quotes': {
      post: {
        tags: ['pricing'],
        summary: 'Preview price quote (public; nothing persisted)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['studioId', 'startsAt', 'durationHours'],
                properties: {
                  studioId: { type: 'string', format: 'uuid' },
                  startsAt: { type: 'string', format: 'date-time' },
                  durationHours: { type: 'integer', minimum: 1, maximum: 24 },
                  equipment: {
                    type: 'array',
                    maxItems: 10,
                    items: equipmentRequestItem,
                  },
                },
              },
              example: { studioId: UUID, startsAt: ISO, durationHours: 2, equipment: [{ equipmentId: UUID2, quantity: 1 }] },
            },
          },
        },
        responses: {
          '200': { description: 'Price quote.', content: { 'application/json': { schema: { $ref: '#/components/schemas/QuoteResponse' }, example: quoteExample } } },
          '400': invalidRequest,
          '404': notFound,
        },
      },
    },
    '/equipment': {
      get: {
        tags: ['equipment'],
        summary: 'List equipment (active only by default)',
        parameters: [
          { name: 'status', in: 'query', required: false, schema: { type: 'string', enum: ['all'] }, description: '`all` requires session + equipment:read' },
          sessionCookie,
        ],
        responses: {
          '200': { description: 'Equipment list.', content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/Equipment' } }, example: [equipmentExample] } } },
          '401': unauthenticated,
          '403': forbidden,
        },
      },
      post: {
        tags: ['equipment'],
        summary: 'Create equipment (equipment:manage)',
        security: [{ sessionCookie: [] }],
        parameters: [sessionCookie],
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/Equipment' }, example: equipmentExample } } },
        responses: {
          '201': { description: 'Created.', content: { 'application/json': { schema: { $ref: '#/components/schemas/Equipment' }, example: equipmentExample } } },
          '400': invalidRequest,
          '401': unauthenticated,
          '403': forbidden,
        },
      },
    },
    '/equipment/{id}': {
      parameters: [idParam],
      get: {
        tags: ['equipment'],
        summary: 'Get equipment',
        description: 'Public; non-ACTIVE records return 404 for anonymous. `?status=all` requires session + equipment:read.',
        parameters: [{ name: 'status', in: 'query', required: false, schema: { type: 'string', enum: ['all'] } }, sessionCookie],
        responses: {
          '200': { description: 'Equipment.', content: { 'application/json': { schema: { $ref: '#/components/schemas/Equipment' }, example: equipmentExample } } },
          '404': notFound,
        },
      },
      patch: {
        tags: ['equipment'],
        summary: 'Update equipment (equipment:manage)',
        security: [{ sessionCookie: [] }],
        parameters: [sessionCookie],
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/Equipment' }, example: equipmentExample } } },
        responses: {
          '200': { description: 'Updated.', content: { 'application/json': { schema: { $ref: '#/components/schemas/Equipment' }, example: equipmentExample } } },
          '400': invalidRequest,
          '401': unauthenticated,
          '403': forbidden,
          '404': notFound,
        },
      },
      delete: {
        tags: ['equipment'],
        summary: 'Delete equipment (equipment:manage; hard delete)',
        security: [{ sessionCookie: [] }],
        parameters: [sessionCookie],
        responses: {
          '204': { description: 'Deleted.' },
          '401': unauthenticated,
          '403': forbidden,
          '404': notFound,
        },
      },
    },
    '/orders': {
      post: {
        tags: ['orders'],
        summary: 'Create order (1 Order = 1 studio; PENDING_PAYMENT + DP)',
        security: [{ sessionCookie: [] }],
        parameters: [
          sessionCookie,
          { name: 'Idempotency-Key', in: 'header', required: true, schema: { type: 'string', minLength: 1, maxLength: 200 }, description: 'Single printable value; same key + same body replays stored response.' },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['studioId', 'startsAt', 'durationHours'],
                properties: {
                  studioId: { type: 'string', format: 'uuid' },
                  startsAt: { type: 'string', format: 'date-time' },
                  durationHours: { type: 'integer', minimum: 1, maximum: 24 },
                  equipment: { type: 'array', maxItems: 10, items: equipmentRequestItem },
                },
              },
              example: { studioId: UUID3, startsAt: ISO, durationHours: 2, equipment: [] },
            },
          },
        },
        responses: {
          '201': { description: 'Order created.', content: { 'application/json': { schema: { $ref: '#/components/schemas/OrderResponse' }, example: orderResponseExample } } },
          '400': invalidRequest,
          '401': unauthenticated,
          '403': forbidden,
          '404': notFound,
          '409': conflict,
          '422': unprocessable,
        },
      },
    },
    '/orders/{id}': {
      parameters: [idParam],
      get: {
        tags: ['orders'],
        summary: 'Get order (session; owner or booking:read-operational; lazy expiry)',
        security: [{ sessionCookie: [] }],
        parameters: [sessionCookie],
        responses: {
          '200': {
            description: 'Order read model.',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    orderId: { type: 'string', format: 'uuid' },
                    status: { type: 'string' },
                    submittedAt: { type: 'string', format: 'date-time', nullable: true },
                    dpDeadlineAt: { type: 'string', format: 'date-time', nullable: true },
                    currency: { type: 'string', example: 'IDR' },
                    totalAmount: moneyString,
                    dpAmount: moneyString,
                    payment: { type: 'object', nullable: true },
                  },
                },
                example: { orderId: UUID, status: 'CONFIRMED', submittedAt: ISO, dpDeadlineAt: '2026-12-07T02:30:00.000Z', currency: 'IDR', totalAmount: '300000', dpAmount: '50000', payment: { providerRef: 'sim_33333333-3333-3333-3333-333333333333', status: 'SUCCEEDED', checkoutUrl: 'https://sim.payments.local/checkout/sim_33333333-3333-3333-3333-333333333333' } },
              },
            },
          },
          '401': unauthenticated,
          '404': notFound,
        },
      },
    },
    '/orders/{id}/payments/initiate': {
      parameters: [idParam],
      post: {
        tags: ['payments'],
        summary: 'Initiate simulated DP payment (session + payment:initiate)',
        security: [{ sessionCookie: [] }],
        parameters: [sessionCookie],
        responses: {
          '201': { description: 'Checkout created.', content: { 'application/json': { schema: { $ref: '#/components/schemas/PaymentInitiateResponse' }, example: paymentInitiateResponseExample } } },
          '401': unauthenticated,
          '403': forbidden,
          '404': notFound,
          '409': conflict,
        },
      },
    },
    '/webhooks/payments': {
      post: {
        tags: ['payments'],
        summary: 'Payment webhook (public; HMAC-SHA256 signed raw body)',
        description: 'Raw request body; signature header `x-signature` (`sha256=<hex>`, aliases accepted); secret from server env.',
        parameters: [
          { name: 'x-signature', in: 'header', required: true, schema: { type: 'string' }, description: '`sha256=<hex>` HMAC-SHA256 over raw body.' },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['eventId', 'providerRef', 'status', 'amount', 'occurredAt'],
                properties: {
                  eventId: { type: 'string' },
                  providerRef: { type: 'string' },
                  status: { type: 'string', enum: ['SUCCEEDED', 'FAILED'] },
                  amount: { oneOf: [{ type: 'string' }, { type: 'integer' }], description: 'BigInt integer as string or integer.' },
                  occurredAt: { type: 'string', format: 'date-time' },
                },
              },
              example: { eventId: 'evt-1', providerRef: 'sim_33333333-3333-3333-3333-333333333333', status: 'SUCCEEDED', amount: '50000', occurredAt: ISO },
            },
          },
        },
        responses: {
          '200': {
            description: 'Webhook processed.',
            content: { 'application/json': { schema: { type: 'object', properties: { status: { type: 'string', enum: ['duplicate', 'already_processed', 'confirmed', 'failed', 'manual_action_required'] } } }, example: { status: 'confirmed' } } },
          },
          '400': invalidRequest,
          '401': { ...unauthenticated, description: 'Invalid signature.', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorEnvelope' }, example: { error: { code: 'INVALID_SIGNATURE', message: 'Invalid webhook signature.', traceId: '01931e5a-7b2c-7c9d-8f1a-2b3c4d5e6f70' } } } } },
          '404': notFound,
          '422': unprocessable,
        },
      },
    },
    '/me/bookings': {
      get: {
        tags: ['bookings'],
        summary: "List the session customer's bookings",
        security: [{ sessionCookie: [] }],
        parameters: [
          sessionCookie,
          { name: 'status', in: 'query', required: false, schema: { type: 'string', enum: ['PENDING_PAYMENT', 'CONFIRMED', 'CHECKED_IN', 'COMPLETED', 'CANCELLED', 'EXPIRED'] } },
          { name: 'date', in: 'query', required: false, schema: { type: 'string', format: 'date' }, description: 'YYYY-MM-DD single-day filter on startsAt.' },
          { name: 'from', in: 'query', required: false, schema: { type: 'string', format: 'date' }, description: 'YYYY-MM-DD inclusive lower bound.' },
          { name: 'to', in: 'query', required: false, schema: { type: 'string', format: 'date' }, description: 'YYYY-MM-DD inclusive upper bound.' },
        ],
        responses: {
          '200': { description: 'Bookings.', content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/BookingView' } }, example: [bookingViewExample] } } },
          '400': invalidRequest,
          '401': unauthenticated,
        },
      },
    },
    '/bookings': {
      get: {
        tags: ['bookings'],
        summary: 'Operational booking list (booking:read-operational)',
        security: [{ sessionCookie: [] }],
        parameters: [
          sessionCookie,
          { name: 'status', in: 'query', required: false, schema: { type: 'string', enum: ['PENDING_PAYMENT', 'CONFIRMED', 'CHECKED_IN', 'COMPLETED', 'CANCELLED', 'EXPIRED'] } },
          { name: 'date', in: 'query', required: false, schema: { type: 'string', format: 'date' } },
          { name: 'from', in: 'query', required: false, schema: { type: 'string', format: 'date' } },
          { name: 'to', in: 'query', required: false, schema: { type: 'string', format: 'date' } },
        ],
        responses: {
          '200': { description: 'Bookings.', content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/BookingView' } }, example: [bookingViewExample] } } },
          '400': invalidRequest,
          '401': unauthenticated,
          '403': forbidden,
        },
      },
    },
    '/bookings/{id}': {
      parameters: [idParam],
      get: {
        tags: ['bookings'],
        summary: 'Get booking (owner or booking:read-operational)',
        security: [{ sessionCookie: [] }],
        parameters: [sessionCookie],
        responses: {
          '200': { description: 'Booking.', content: { 'application/json': { schema: { $ref: '#/components/schemas/BookingView' }, example: bookingViewExample } } },
          '401': unauthenticated,
          '403': forbidden,
          '404': notFound,
        },
      },
    },
    '/bookings/{id}/cancel': {
      parameters: [idParam],
      post: {
        tags: ['bookings'],
        summary: 'Cancel booking (owner or booking:cancel:manage; 24h DP rule)',
        security: [{ sessionCookie: [] }],
        parameters: [sessionCookie],
        responses: {
          '200': {
            description: 'Cancelled booking view + note.',
            content: { 'application/json': { schema: { allOf: [{ $ref: '#/components/schemas/BookingView' }, { type: 'object', properties: { note: { type: 'string' } } }] }, example: { ...bookingViewExample, status: 'CANCELLED', orderStatus: 'CANCELLED', cancelledAt: ISO, cancelNote: 'DP hangus', note: 'DP hangus' } } },
          },
          '401': unauthenticated,
          '403': forbidden,
          '404': notFound,
          '409': conflict,
        },
      },
    },
    '/bookings/{id}/status': {
      parameters: [idParam],
      patch: {
        tags: ['bookings'],
        summary: 'Staff status transition (booking:read-operational; CONFIRMED->CHECKED_IN->COMPLETED)',
        security: [{ sessionCookie: [] }],
        parameters: [sessionCookie],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { type: 'object', required: ['status'], properties: { status: { type: 'string', enum: ['CHECKED_IN', 'COMPLETED'] } } },
              example: { status: 'CHECKED_IN' },
            },
          },
        },
        responses: {
          '200': { description: 'Updated booking.', content: { 'application/json': { schema: { $ref: '#/components/schemas/BookingView' }, example: { ...bookingViewExample, status: 'CHECKED_IN' } } } },
          '400': invalidRequest,
          '401': unauthenticated,
          '403': forbidden,
          '404': notFound,
          '409': conflict,
        },
      },
    },
    '/auth/verify-email/resend': {
      post: {
        tags: ['auth'],
        summary: 'Resend verification email (B2; enumeration-safe; always 202)',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { type: 'object', required: ['email'], properties: { email: { type: 'string', format: 'email' } } }, example: { email: 'budi@example.test' } } },
        },
        responses: {
          '202': { description: 'Accepted; identical for existing/unknown; reveals nothing.', content: { 'application/json': { schema: { type: 'object', properties: { message: { type: 'string' } } }, example: { message: ACCEPTED_GENERIC_EXAMPLE } } } },
          '400': invalidRequest,
        },
      },
    },
    '/auth/password/forgot': {
      post: {
        tags: ['auth'],
        summary: 'Forgot password (B1; enumeration-safe; always 202)',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { type: 'object', required: ['email'], properties: { email: { type: 'string', format: 'email' } } }, example: { email: 'budi@example.test' } } },
        },
        responses: {
          '202': { description: 'Accepted; identical for existing/unknown.', content: { 'application/json': { schema: { type: 'object', properties: { message: { type: 'string' } } }, example: { message: ACCEPTED_GENERIC_EXAMPLE } } } },
          '400': invalidRequest,
        },
      },
    },
    '/auth/password/reset': {
      post: {
        tags: ['auth'],
        summary: 'Reset password with one-time token (B1; revokes ALL sessions)',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { type: 'object', required: ['token', 'password'], properties: { token: { type: 'string' }, password: { type: 'string', minLength: 1, maxLength: 1024 } } }, example: { token: 'one-time-token', password: 'NewSecret123!' } } },
        },
        responses: {
          '200': { description: 'Password reset.', content: { 'application/json': { schema: { type: 'object', properties: { reset: { type: 'boolean', example: true } } }, example: { reset: true } } } },
          '400': { ...invalidRequest, description: 'Invalid token or invalid request.', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorEnvelope' }, example: { error: { code: 'INVALID_TOKEN', message: 'Password reset token is invalid or expired.', traceId: '01931e5a-7b2c-7c9d-8f1a-2b3c4d5e6f70' } } } } },
        },
      },
    },
    '/studio-blocks': {
      get: {
        tags: ['blocks'],
        summary: 'List studio schedule blocks (studio:block:resolve)',
        security: [{ sessionCookie: [] }],
        parameters: [
          sessionCookie,
          { name: 'studioId', in: 'query', required: false, schema: { type: 'string', format: 'uuid' } },
          { name: 'from', in: 'query', required: false, schema: { type: 'string', format: 'date-time' } },
          { name: 'to', in: 'query', required: false, schema: { type: 'string', format: 'date-time' } },
        ],
        responses: {
          '200': { description: 'Studio blocks.', content: { 'application/json': { schema: { type: 'array', items: studioBlockSchema }, example: [studioBlockExample] } } },
          '400': invalidRequest, '401': unauthenticated, '403': forbidden,
        },
      },
      post: {
        tags: ['blocks'],
        summary: 'Create studio schedule block (Manager; studio:block:create)',
        security: [{ sessionCookie: [] }],
        parameters: [sessionCookie],
        requestBody: { required: true, content: { 'application/json': { schema: studioBlockCreateSchema, example: studioBlockCreateExample } } },
        responses: {
          '201': { description: 'Created.', content: { 'application/json': { schema: studioBlockSchema, example: studioBlockExample } } },
          '400': invalidRequest, '401': unauthenticated, '403': forbidden,
        },
      },
    },
    '/studio-blocks/{id}': {
      parameters: [idParam],
      delete: {
        tags: ['blocks'],
        summary: 'Delete studio schedule block (studio:block:resolve)',
        security: [{ sessionCookie: [] }],
        parameters: [sessionCookie],
        responses: { '204': { description: 'Deleted.' }, '400': invalidRequest, '401': unauthenticated, '403': forbidden, '404': notFound },
      },
    },
    '/equipment-blocks': {
      get: {
        tags: ['blocks'],
        summary: 'List equipment schedule blocks (equipment:block:manage)',
        security: [{ sessionCookie: [] }],
        parameters: [
          sessionCookie,
          { name: 'equipmentId', in: 'query', required: false, schema: { type: 'string', format: 'uuid' } },
          { name: 'from', in: 'query', required: false, schema: { type: 'string', format: 'date-time' } },
          { name: 'to', in: 'query', required: false, schema: { type: 'string', format: 'date-time' } },
        ],
        responses: {
          '200': { description: 'Equipment blocks.', content: { 'application/json': { schema: { type: 'array', items: equipmentBlockSchema }, example: [equipmentBlockExample] } } },
          '400': invalidRequest, '401': unauthenticated, '403': forbidden,
        },
      },
      post: {
        tags: ['blocks'],
        summary: 'Create equipment schedule block (Manager; equipment:block:manage)',
        security: [{ sessionCookie: [] }],
        parameters: [sessionCookie],
        requestBody: { required: true, content: { 'application/json': { schema: equipmentBlockCreateSchema, example: equipmentBlockCreateExample } } },
        responses: {
          '201': { description: 'Created.', content: { 'application/json': { schema: equipmentBlockSchema, example: equipmentBlockExample } } },
          '400': invalidRequest, '401': unauthenticated, '403': forbidden,
        },
      },
    },
    '/equipment-blocks/{id}': {
      parameters: [idParam],
      delete: {
        tags: ['blocks'],
        summary: 'Delete equipment schedule block (equipment:block:manage)',
        security: [{ sessionCookie: [] }],
        parameters: [sessionCookie],
        responses: { '204': { description: 'Deleted.' }, '400': invalidRequest, '401': unauthenticated, '403': forbidden, '404': notFound },
      },
    },
    '/assisted/orders': {
      post: {
        tags: ['orders'],
        summary: 'Assisted booking (customer:lookup + booking:create:assisted; find-or-create customer)',
        security: [{ sessionCookie: [] }],
        parameters: [
          sessionCookie,
          { name: 'Idempotency-Key', in: 'header', required: false, schema: { type: 'string', minLength: 1, maxLength: 200 }, description: 'Single printable value; invalid -> 400. If omitted, a server-generated uuid key is used.' },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['customer', 'studioId', 'startsAt', 'durationHours'],
                properties: {
                  customer: { type: 'object', required: ['email'], properties: { email: { type: 'string', format: 'email' }, fullName: { type: 'string', description: 'Required when creating a new customer.' }, phone: { type: 'string' } } },
                  studioId: { type: 'string', format: 'uuid' },
                  startsAt: { type: 'string', format: 'date-time' },
                  durationHours: { type: 'integer', minimum: 1, maximum: 24 },
                  equipment: { type: 'array', maxItems: 10, items: equipmentRequestItem },
                },
              },
              example: { customer: { email: 'customer@example.test', fullName: 'Budi Santoso', phone: '+6281234567890' }, studioId: UUID3, startsAt: ISO, durationHours: 2, equipment: [] },
            },
          },
        },
        responses: {
          '201': { description: 'Order created (same as POST /orders + customerId).', content: { 'application/json': { schema: { allOf: [{ $ref: '#/components/schemas/OrderResponse' }, { type: 'object', properties: { customerId: { type: 'string', format: 'uuid' } } }] }, example: { ...orderResponseExample, customerId: UUID } } } },
          '400': invalidRequest, '401': unauthenticated, '403': forbidden, '404': notFound, '409': conflict, '422': unprocessable,
        },
      },
    },
    '/rbac/roles': {
      get: {
        tags: ['rbac'],
        summary: 'List roles (role:read)',
        security: [{ sessionCookie: [] }],
        parameters: [sessionCookie],
        responses: {
          '200': { description: 'Roles.', content: { 'application/json': { schema: { type: 'array', items: { type: 'object' } }, example: [{ code: 'CUSTOMER', name: 'CUSTOMER', isBuiltin: true, isArchived: false }] } } },
          '401': unauthenticated,
          '403': forbidden,
        },
      },
    },
    '/docs': {
      get: {
        tags: ['docs'],
        summary: 'Swagger UI',
        responses: {
          '200': { description: 'HTML page.', content: { 'text/html': { schema: { type: 'string' }, example: '<html><title>Studio VMS API</title></html>' } } },
        },
      },
    },
    '/docs/openapi.json': {
      get: {
        tags: ['docs'],
        summary: 'OpenAPI document',
        responses: {
          '200': { description: 'This document.', content: { 'application/json': { schema: { type: 'object' }, example: { openapi: '3.0.3', info: { title: 'Studio VMS API', version: '0.3.0' }, paths: {} } } } },
        },
      },
    },
  },
} as const;
