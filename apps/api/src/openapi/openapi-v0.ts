// A6 (MVP H3) OpenAPI v0 — hand-written OpenAPI 3.0.3 document (no dependency).
// Served at GET /docs/openapi.json; Swagger UI at GET /docs.
const errorEnvelope = {
  type: 'object',
  required: ['error'],
  properties: {
    error: {
      type: 'object',
      required: ['code', 'message'],
      properties: {
        code: { type: 'string', example: 'INVALID_REQUEST' },
        message: { type: 'string', example: 'The request is invalid.' },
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
        example: { error: { code, message } },
      },
    },
  };
}

const UUID = '11111111-1111-1111-1111-111111111111';
const UUID2 = '22222222-2222-2222-2222-222222222222';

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

const availabilityExample = {
  available: true,
  reasons: [],
  studioId: UUID,
  startsAt: '2026-12-07T02:00:00.000Z',
  endsAt: '2026-12-07T04:00:00.000Z',
  equipment: [],
} as const;

const quoteExample = {
  studioId: UUID,
  startsAt: '2026-12-07T02:00:00.000Z',
  endsAt: '2026-12-07T04:00:00.000Z',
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

const notFound = errorResponse('Not found.', 'NOT_FOUND', 'Not found.');
const invalidRequest = errorResponse('Invalid request.', 'INVALID_REQUEST', 'The request is invalid.');
const unauthenticated = errorResponse('Authentication required.', 'UNAUTHENTICATED', 'Authentication required.');
const forbidden = errorResponse('Permission denied.', 'FORBIDDEN', 'You do not have permission to perform this action.');

const sessionCookie = {
  name: 'vms_session',
  in: 'cookie',
  required: false,
  schema: { type: 'string' },
  description: 'Server-side session cookie (HttpOnly).',
} as const;

export const openApiV0 = {
  openapi: '3.0.3',
  info: {
    title: 'Studio VMS API',
    version: '0.1.0',
    description: 'OpenAPI v0 for the Studio VMS MVP (1 Order = 1 studio; quote is preview-only).',
  },
  servers: [{ url: '/' }],
  components: {
    schemas: {
      ErrorEnvelope: errorEnvelope,
      Studio: studioSchema,
      Equipment: equipmentSchema,
      AvailabilityResult: {
        type: 'object',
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
      },
      Quote: {
        type: 'object',
        properties: {
          studioId: { type: 'string', format: 'uuid' },
          startsAt: { type: 'string', format: 'date-time' },
          endsAt: { type: 'string', format: 'date-time' },
          durationHours: { type: 'integer' },
          currency: { type: 'string', example: 'IDR' },
          studioSubtotal: { type: 'string' },
          equipmentSubtotal: { type: 'string' },
          total: { type: 'string' },
          dpAmount: { type: 'string' },
          available: { type: 'boolean' },
          reasons: { type: 'array', items: { type: 'string' } },
          lines: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                lineType: { type: 'string', enum: ['STUDIO', 'EQUIPMENT'] },
                sourceId: { type: 'string', format: 'uuid' },
                description: { type: 'string' },
                quantity: { type: 'integer' },
                unitPrice: { type: 'string' },
                lineAmount: { type: 'string' },
              },
            },
          },
        },
      },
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
          '400': { ...invalidRequest, description: 'Invalid token or invalid request.', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorEnvelope' }, example: { error: { code: 'INVALID_TOKEN', message: 'Verification token is invalid, expired, or already used.' } } } } },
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
          '401': { ...unauthenticated, description: 'Invalid credentials.', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorEnvelope' }, example: { error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' } } } } },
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
          '200': { description: 'Studio list.', content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/Studio' } }, example: [] } } },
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
          '201': { description: 'Created.', content: { 'application/json': { schema: { $ref: '#/components/schemas/Studio' } } } },
          '400': invalidRequest,
          '401': unauthenticated,
          '403': forbidden,
        },
      },
    },
    '/studios/{id}': {
      parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
      get: {
        tags: ['studios'],
        summary: 'Get studio',
        responses: {
          '200': { description: 'Studio.', content: { 'application/json': { schema: { $ref: '#/components/schemas/Studio' } } } },
          '404': notFound,
        },
      },
      patch: {
        tags: ['studios'],
        summary: 'Update studio (studio:update)',
        security: [{ sessionCookie: [] }],
        parameters: [sessionCookie],
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/Studio' } } } },
        responses: {
          '200': { description: 'Updated.', content: { 'application/json': { schema: { $ref: '#/components/schemas/Studio' } } } },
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
          { name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } },
          { name: 'startsAt', in: 'query', required: true, schema: { type: 'string', format: 'date-time' }, description: 'ISO-8601 datetime with offset or Z' },
          { name: 'durationHours', in: 'query', required: true, schema: { type: 'integer', minimum: 1, maximum: 24 } },
          { name: 'equipment', in: 'query', required: false, schema: { type: 'array', items: { type: 'string' } }, description: 'Repeated `<uuid>:<quantity>`.', explode: true },
        ],
        responses: {
          '200': {
            description: 'Availability result.',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/AvailabilityResult' }, example: availabilityExample } },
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
                    items: { type: 'object', required: ['equipmentId', 'quantity'], properties: { equipmentId: { type: 'string', format: 'uuid' }, quantity: { type: 'integer', minimum: 1 } } },
                  },
                },
              },
              example: { studioId: UUID, startsAt: '2026-12-07T02:00:00.000Z', durationHours: 2, equipment: [{ equipmentId: UUID2, quantity: 1 }] },
            },
          },
        },
        responses: {
          '200': { description: 'Price quote.', content: { 'application/json': { schema: { $ref: '#/components/schemas/Quote' }, example: quoteExample } } },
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
          '200': { description: 'Equipment list.', content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/Equipment' } }, example: [] } } },
          '401': unauthenticated,
          '403': forbidden,
        },
      },
      post: {
        tags: ['equipment'],
        summary: 'Create equipment (equipment:manage)',
        security: [{ sessionCookie: [] }],
        parameters: [sessionCookie],
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/Equipment' } } } },
        responses: {
          '201': { description: 'Created.', content: { 'application/json': { schema: { $ref: '#/components/schemas/Equipment' } } } },
          '400': invalidRequest,
          '401': unauthenticated,
          '403': forbidden,
        },
      },
    },
    '/equipment/{id}': {
      parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
      get: {
        tags: ['equipment'],
        summary: 'Get equipment',
        responses: {
          '200': { description: 'Equipment.', content: { 'application/json': { schema: { $ref: '#/components/schemas/Equipment' } } } },
          '404': notFound,
        },
      },
      patch: {
        tags: ['equipment'],
        summary: 'Update equipment (equipment:manage)',
        security: [{ sessionCookie: [] }],
        parameters: [sessionCookie],
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/Equipment' } } } },
        responses: {
          '200': { description: 'Updated.', content: { 'application/json': { schema: { $ref: '#/components/schemas/Equipment' } } } },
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
  },
} as const;
