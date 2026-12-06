// A8 (MVP H5): payment gateway port. Provider-neutral; no external SDK.
// Webhook verification is provider-specific; the webhook secret is read from
// ENV only and is NEVER persisted or logged.
export interface CheckoutInput {
  orderId: string;
  amount: bigint;
  currency: string;
  expiresAt: Date;
}

export interface CheckoutResult {
  providerRef: string;
  checkoutUrl: string;
  expiresAt: Date;
}

export type PaymentEventStatus = 'SUCCEEDED' | 'FAILED';

export interface PaymentEvent {
  provider: string;
  eventId: string;
  providerRef: string;
  status: PaymentEventStatus;
  amount: bigint;
  occurredAt: Date;
}

export interface PaymentGateway {
  readonly provider: string;
  createCheckout(input: CheckoutInput): Promise<CheckoutResult>;
  verifyWebhook(rawBody: Buffer, signature: string | undefined): PaymentEvent | null;
}

export const PAYMENT_GATEWAY = 'PAYMENT_GATEWAY';

export const PAYMENT_WEBHOOK_SECRET_NOT_CONFIGURED = 'PAYMENT_WEBHOOK_SECRET_NOT_CONFIGURED';
export const INVALID_WEBHOOK_PAYLOAD = 'INVALID_WEBHOOK_PAYLOAD';
export const INVALID_SIGNATURE = 'INVALID_SIGNATURE';

// Gateway-level failures. `code` matches the stable public error code.
export class PaymentWebhookConfigError extends Error {
  readonly code = PAYMENT_WEBHOOK_SECRET_NOT_CONFIGURED;
  constructor(message = PAYMENT_WEBHOOK_SECRET_NOT_CONFIGURED) {
    super(message);
    this.name = 'PaymentWebhookConfigError';
  }
}

export class InvalidWebhookPayloadError extends Error {
  readonly code = INVALID_WEBHOOK_PAYLOAD;
  constructor(message = INVALID_WEBHOOK_PAYLOAD) {
    super(message.startsWith(INVALID_WEBHOOK_PAYLOAD) ? message : `${INVALID_WEBHOOK_PAYLOAD}: ${message}`);
    this.name = 'InvalidWebhookPayloadError';
  }
}
