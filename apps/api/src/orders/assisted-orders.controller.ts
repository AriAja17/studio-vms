// B4 (MVP H8) assisted booking. POST /assisted/orders
// OriginGuard + SessionAuthGuard + customer:lookup + booking:create:assisted.
// Find-or-create customer (AccountService.findOrCreateAssistedCustomer;
// fullName required when creating) then create order through the same
// OrdersService.createOrder flow. Idempotency key derived from a required
// `Idempotency-Key` header, else a server-generated uuid. Idempotency namespace
// `POST /assisted/orders` (separate from `POST /orders`, F3). Response = POST
// /orders response + customerId.
import { BadRequestException, Body, Controller, Headers, HttpCode, Post, Req, Res, UseGuards } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { AccountService } from '../auth/account.service';
import { OriginGuard } from '../auth/origin.guard';
import { SessionAuthGuard } from '../auth/session-auth.guard';
import { isUuidFormat, isValidDurationHours, parseIsoDateTimeWithOffset } from '../availability/time';
import { PermissionsGuard } from '../rbac/permissions.guard';
import { RequirePermissions } from '../rbac/require-permissions.decorator';
import { EquipmentRequest } from '../availability/availability.dto';
import { mergeEquipmentRequests } from '../availability/availability.service';
import { validateIdempotencyKey } from './orders.dto';
import { ASSISTED_ORDER_ENDPOINT, OrdersService } from './orders.service';

interface AuthedRequest {
  user?: { id: string };
}

interface ResponseLike {
  status(code: number): { json(body: unknown): void };
}

const ASSISTED_KEYS = ['customer', 'studioId', 'startsAt', 'durationHours', 'equipment'] as const;
const CUSTOMER_KEYS = ['email', 'fullName', 'phone'] as const;
const EQUIPMENT_KEYS = ['equipmentId', 'quantity'] as const;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasOnlyKeys(value: Record<string, unknown>, allowed: readonly string[]): boolean {
  return Object.keys(value).every((key) => allowed.includes(key));
}

function invalidRequest(message: string): BadRequestException {
  return new BadRequestException({ code: 'INVALID_REQUEST', message });
}

interface AssistedOrderBody {
  customer: { email: string; fullName?: string; phone?: string };
  studioId: string;
  startsAt: Date;
  durationHours: number;
  equipment: EquipmentRequest[];
}

function parseEquipmentList(raw: unknown): EquipmentRequest[] | null {
  if (!Array.isArray(raw)) return null;
  const result: EquipmentRequest[] = [];
  for (const item of raw) {
    if (!isPlainObject(item) || !hasOnlyKeys(item, EQUIPMENT_KEYS)) return null;
    if (!isUuidFormat(item.equipmentId)) return null;
    if (typeof item.quantity !== 'number' || !Number.isSafeInteger(item.quantity) || item.quantity < 1) return null;
    result.push({ equipmentId: item.equipmentId, quantity: item.quantity });
  }
  return result;
}

function validateAssistedBody(body: unknown): AssistedOrderBody | null {
  if (!isPlainObject(body) || !hasOnlyKeys(body, ASSISTED_KEYS)) return null;

  const customer = body.customer;
  if (!isPlainObject(customer) || !hasOnlyKeys(customer, CUSTOMER_KEYS)) return null;
  if (typeof customer.email !== 'string' || customer.email.trim().length === 0 || !customer.email.includes('@')) return null;
  if (customer.fullName !== undefined && (typeof customer.fullName !== 'string' || customer.fullName.trim().length === 0)) return null;
  if (customer.phone !== undefined && typeof customer.phone !== 'string') return null;

  if (!isUuidFormat(body.studioId)) return null;
  if (typeof body.startsAt !== 'string') return null;
  const startsAt = parseIsoDateTimeWithOffset(body.startsAt);
  if (startsAt === null) return null;
  if (!isValidDurationHours(body.durationHours)) return null;

  let equipment: EquipmentRequest[] = [];
  if (body.equipment !== undefined) {
    const parsed = parseEquipmentList(body.equipment);
    if (parsed === null) return null;
    equipment = mergeEquipmentRequests(parsed);
  }

  return {
    customer: {
      email: customer.email.trim(),
      ...(customer.fullName !== undefined ? { fullName: customer.fullName.trim() } : {}),
      ...(customer.phone !== undefined ? { phone: customer.phone } : {}),
    },
    studioId: body.studioId,
    startsAt,
    durationHours: body.durationHours,
    equipment,
  };
}

@Controller('assisted')
@UseGuards(OriginGuard)
export class AssistedOrdersController {
  constructor(
    private readonly orders: OrdersService,
    private readonly accountService: AccountService,
  ) {}

  @Post('orders')
  @HttpCode(201)
  @UseGuards(SessionAuthGuard, PermissionsGuard)
  @RequirePermissions('customer:lookup', 'booking:create:assisted')
  async create(
    @Req() _request: AuthedRequest,
    @Res() response: ResponseLike,
    @Body() body: unknown,
    @Headers('idempotency-key') idempotencyKeyHeader: string | string[] | undefined,
  ): Promise<void> {
    const parsed = validateAssistedBody(body);
    if (!parsed) throw invalidRequest('Assisted order request is invalid.');

    // Idempotency key: derived from `Idempotency-Key` header when provided
    // (single printable 1..200; invalid -> 400); otherwise a server-generated
    // uuid is used. Documented in OpenAPI.
    const headerProvided = idempotencyKeyHeader !== undefined && !(Array.isArray(idempotencyKeyHeader) && idempotencyKeyHeader.length === 0);
    const headerKey = validateIdempotencyKey(idempotencyKeyHeader);
    if (headerProvided && headerKey === null) {
      throw new BadRequestException({ code: 'IDEMPOTENCY_KEY_REQUIRED', message: 'A valid Idempotency-Key header is required.' });
    }
    const idempotencyKey = headerKey ?? `assisted-${randomUUID()}`;

    // find-or-create customer (fullName required when creating a new customer).
    let customerId: string;
    try {
      const result = await this.accountService.findOrCreateAssistedCustomer({
        email: parsed.customer.email,
        ...(parsed.customer.fullName !== undefined ? { fullName: parsed.customer.fullName } : {}),
        ...(parsed.customer.phone !== undefined ? { phone: parsed.customer.phone } : {}),
      });
      customerId = result.userId;
    } catch (error) {
      if (error instanceof Error && error.message === 'INVALID_FULL_NAME') {
        throw invalidRequest('customer.fullName is required when creating a new customer.');
      }
      if (error instanceof Error && (error.message === 'INVALID_EMAIL' || error.message === 'INVALID_FULL_NAME')) {
        throw invalidRequest('customer is invalid.');
      }
      throw error;
    }

    // F3 (H8 follow-up): separate idempotency namespace; a key used on
    // POST /orders must not replay across POST /assisted/orders.
    const order = await this.orders.createOrder(
      customerId,
      idempotencyKey,
      {
        studioId: parsed.studioId,
        startsAt: parsed.startsAt,
        durationHours: parsed.durationHours,
        equipment: parsed.equipment,
      },
      ASSISTED_ORDER_ENDPOINT, // 'POST /assisted/orders'
    );

    response.status(order.status).json({ ...order.body, customerId });
  }
}
