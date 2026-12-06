// A8 (MVP H5): DP payment initiation + signed webhook.
// POST /orders/:id/payments/initiate: Origin + session + `payment:initiate` -> 201.
// POST /webhooks/payments: PUBLIC (no session, no Origin guard), @HttpCode(200);
// reads req.rawBody (Buffer); absent raw body -> 400 INVALID_REQUEST.
// Error envelope `{ error: { code, message, traceId, details? } }`.
import { Controller, Headers, HttpCode, Param, Post, Req, UseGuards } from '@nestjs/common';
import { OriginGuard } from '../auth/origin.guard';
import { SessionAuthGuard } from '../auth/session-auth.guard';
import { HttpError } from '../common/http-error';
import { PermissionsGuard } from '../rbac/permissions.guard';
import { RequirePermissions } from '../rbac/require-permissions.decorator';
import { PaymentsService } from './payments.service';

interface AuthedRequest {
  user?: { id: string };
  rawBody?: Buffer;
}

// Signature header carrying `sha256=<hex>`. Primary `x-signature`; common
// aliases accepted for interoperability. Never logged.
const SIGNATURE_HEADERS = ['x-signature', 'x-webhook-signature', 'x-payment-signature', 'x-hub-signature-256', 'signature'] as const;

@Controller()
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Post('orders/:id/payments/initiate')
  @UseGuards(OriginGuard, SessionAuthGuard, PermissionsGuard)
  @RequirePermissions('payment:initiate')
  async initiate(@Param('id') orderId: string, @Req() request: AuthedRequest): Promise<unknown> {
    const customerId = request.user?.id;
    if (!customerId) throw new HttpError(400, 'INVALID_REQUEST', 'Order request is invalid.');
    return this.payments.initiate(orderId, customerId);
  }

  @Post('webhooks/payments')
  @HttpCode(200)
  async webhook(@Req() request: AuthedRequest, @Headers() headers: Record<string, string | string[] | undefined>): Promise<unknown> {
    const rawBody = request.rawBody;
    // raw body absent or empty -> 400 INVALID_REQUEST
    if (!Buffer.isBuffer(rawBody) || rawBody.length === 0) throw new HttpError(400, 'INVALID_REQUEST', 'Raw request body is required.');
    const signature = extractSignature(headers);
    return this.payments.handleWebhook(rawBody, signature);
  }
}

function extractSignature(headers: Record<string, string | string[] | undefined>): string | undefined {
  for (const name of SIGNATURE_HEADERS) {
    const value = headers[name] ?? headers[name.toLowerCase()];
    if (typeof value === 'string' && value.length > 0) return value;
    if (Array.isArray(value) && typeof value[0] === 'string' && value[0].length > 0) return value[0];
  }
  return undefined;
}
