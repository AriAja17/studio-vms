// A7 (MVP H4) POST /orders. Origin CSRF + session auth + `order:create`.
// `Idempotency-Key` required -> 400 IDEMPOTENCY_KEY_REQUIRED; body invalid ->
// 400 INVALID_REQUEST; returns 201 (or stored status on replay); error
// envelope `{ error: { code, message } }`.
import { BadRequestException, Body, Controller, Headers, Post, Req, Res, UseGuards } from '@nestjs/common';
import { OriginGuard } from '../auth/origin.guard';
import { SessionAuthGuard } from '../auth/session-auth.guard';
import { PermissionsGuard } from '../rbac/permissions.guard';
import { RequirePermissions } from '../rbac/require-permissions.decorator';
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
  constructor(private readonly orders: OrdersService) {}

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
}
