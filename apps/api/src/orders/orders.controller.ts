// A7 (MVP H4) POST /orders. Origin CSRF + session auth + `order:create`.
// `Idempotency-Key` required -> 400 IDEMPOTENCY_KEY_REQUIRED; body invalid ->
// 400 INVALID_REQUEST; returns 201 (or stored status on replay); error
// envelope `{ error: { code, message, traceId, details? } }`.
// A8 (MVP H5): GET /orders/:id session; owner or `booking:read-operational`;
// lazy expiry first; 404 otherwise.
import { BadRequestException, Body, Controller, Get, Headers, Param, Post, Req, Res, UseGuards } from '@nestjs/common';
import { OriginGuard } from '../auth/origin.guard';
import { SessionAuthGuard } from '../auth/session-auth.guard';
import { HttpError } from '../common/http-error';
import { PermissionsGuard } from '../rbac/permissions.guard';
import { RequirePermissions } from '../rbac/require-permissions.decorator';
import { RbacService } from '../rbac/rbac.service';
import { validateCreateOrderBody, validateIdempotencyKey } from './orders.dto';
import { OrdersService } from './orders.service';

interface AuthedRequest {
  user?: { id: string };
}

interface ResponseLike {
  status(code: number): { json(body: unknown): void };
}

@Controller('orders')
@UseGuards(OriginGuard)
export class OrdersController {
  constructor(
    private readonly orders: OrdersService,
    private readonly rbac: RbacService,
  ) {}

  @Post()
  @UseGuards(SessionAuthGuard, PermissionsGuard)
  @RequirePermissions('order:create')
  async create(
    @Req() request: AuthedRequest,
    @Res() response: ResponseLike,
    @Body() body: unknown,
    @Headers('idempotency-key') idempotencyKeyHeader: string | string[] | undefined,
  ): Promise<void> {
    const idempotencyKey = validateIdempotencyKey(idempotencyKeyHeader);
    if (idempotencyKey === null) {
      throw new BadRequestException({ code: 'IDEMPOTENCY_KEY_REQUIRED', message: 'A valid Idempotency-Key header is required.' });
    }

    const parsed = validateCreateOrderBody(body);
    if (!parsed.ok) throw new BadRequestException({ code: 'INVALID_REQUEST', message: 'Order request is invalid.' });

    const customerId = request.user?.id;
    if (!customerId) throw new BadRequestException({ code: 'INVALID_REQUEST', message: 'Order request is invalid.' });

    const result = await this.orders.createOrder(customerId, idempotencyKey, parsed.value);
    response.status(result.status).json(result.body);
  }

  // A8 (MVP H5): order read model; owner or `booking:read-operational`.
  @Get(':id')
  @UseGuards(SessionAuthGuard)
  async read(@Param('id') orderId: string, @Req() request: AuthedRequest): Promise<unknown> {
    const userId = request.user?.id;
    if (!userId) throw new HttpError(401, 'UNAUTHENTICATED', 'Authentication required.');
    // Lazy expiry first.
    await this.orders.expireOverdueOrder(orderId);
    const model = await this.orders.getOrderReadModel(orderId);
    if (!model) throw new HttpError(404, 'NOT_FOUND', 'Order not found.');
    const isOwner = model.customerId === userId;
    const canReadOperational = await this.rbac.hasPermission(userId, 'booking:read-operational');
    if (!isOwner && !canReadOperational) throw new HttpError(404, 'NOT_FOUND', 'Order not found.');
    return {
      orderId: model.orderId,
      status: model.status,
      submittedAt: model.submittedAt,
      dpDeadlineAt: model.dpDeadlineAt,
      currency: model.currency,
      totalAmount: model.totalAmount,
      dpAmount: model.dpAmount,
      payment: model.payment,
    };
  }
}
