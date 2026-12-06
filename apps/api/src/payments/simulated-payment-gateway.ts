// A8 (MVP H5): simulated payment gateway adapter.
// provider = SIMULATED; checkout URL on sim.payments.local; webhook HMAC-SHA256
// over raw bytes, signature form `sha256=<hex>`, constant-time compare with
// length check first. Secret from process.env.PAYMENT_WEBHOOK_SECRET; unset or
// empty -> PaymentWebhookConfigError (fail closed, never a default). Malformed
// payload after valid signature -> InvalidWebhookPayloadError (never a fake
// event). The secret value is never written to any file, log, or message.
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import {
  CheckoutInput,
  CheckoutResult,
  InvalidWebhookPayloadError,
  PaymentEvent,
  PaymentEventStatus,
  PaymentGateway,
  PaymentWebhookConfigError,
} from './payment-gateway';

export const SIMULATED_PROVIDER = 'SIMULATED';
export const PAYMENT_WEBHOOK_SECRET_ENV = 'PAYMENT_WEBHOOK_SECRET';
export const CHECKOUT_URL_PREFIX = 'https://sim.payments.local/checkout/';
const PROVIDER_REF_PREFIX = 'sim_';

// (Stable error codes live on the thrown error classes in payment-gateway.ts.)

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// amount: integer string or integer number -> BigInt. Non-integer -> null.
function parseAmount(value: unknown): bigint | null {
  if (typeof value === 'number') {
    if (!Number.isSafeInteger(value)) return null;
    return BigInt(value);
  }
  if (typeof value === 'string') {
    const s = value.trim();
    if (s.length === 0 || !/^[+-]?\d+$/.test(s)) return null;
    try {
      return BigInt(s);
    } catch {
      return null;
    }
  }
  return null;
}

function parseOccurredAt(value: unknown): Date | null {
  if (typeof value !== 'string' || value.trim().length === 0) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date;
}

function malformed(reason: string): never {
  // Reason strings are static; never echo payload contents or secrets.
  throw new InvalidWebhookPayloadError(`Webhook payload is malformed: ${reason}`);
}

function parsePaymentEvent(rawBody: Buffer): PaymentEvent {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody.toString('utf8'));
  } catch {
    return malformed('body is not valid JSON');
  }
  if (!isPlainObject(parsed)) return malformed('body is not an object');

  const eventId = parsed.eventId;
  if (typeof eventId !== 'string' || eventId.length === 0) return malformed('eventId');

  const providerRef = parsed.providerRef;
  if (typeof providerRef !== 'string' || providerRef.length === 0) return malformed('providerRef');

  const status = parsed.status;
  if (status !== 'SUCCEEDED' && status !== 'FAILED') return malformed('status');
  const paymentStatus: PaymentEventStatus = status;

  const amount = parseAmount(parsed.amount);
  if (amount === null) return malformed('amount');

  const occurredAt = parseOccurredAt(parsed.occurredAt);
  if (occurredAt === null) return malformed('occurredAt');

  return {
    provider: SIMULATED_PROVIDER,
    eventId,
    providerRef,
    status: paymentStatus,
    amount,
    occurredAt,
  };
}

export class SimulatedPaymentGateway implements PaymentGateway {
  readonly provider = SIMULATED_PROVIDER;

  async createCheckout(input: CheckoutInput): Promise<CheckoutResult> {
    const providerRef = PROVIDER_REF_PREFIX + randomUUID();
    return {
      providerRef,
      checkoutUrl: CHECKOUT_URL_PREFIX + providerRef,
      expiresAt: input.expiresAt,
    };
  }

  verifyWebhook(rawBody: Buffer, signature: string | undefined): PaymentEvent | null {
    const secret = process.env[PAYMENT_WEBHOOK_SECRET_ENV];
    if (typeof secret !== 'string' || secret.length === 0) {
      // Fail closed. Never fall back to a default secret.
      throw new PaymentWebhookConfigError();
    }

    if (typeof signature !== 'string' || signature.length === 0) return null;
    const match = /^sha256=([0-9a-fA-F]+)$/.exec(signature);
    if (!match) return null;

    const providedHex = match[1].toLowerCase();
    const expectedHex = createHmac('sha256', secret).update(rawBody).digest('hex');
    const provided = Buffer.from(providedHex, 'utf8');
    const expected = Buffer.from(expectedHex, 'utf8');
    if (provided.length !== expected.length) return null; // length check first
    if (!timingSafeEqual(provided, expected)) return null;

    return parsePaymentEvent(rawBody);
  }
}

// Small helper for tests/demo tooling. Returns `sha256=<hex>`; never logs the secret.
export function signSimulatedPayload(rawBody: string, secret: string): string {
  const hex = createHmac('sha256', secret).update(rawBody, 'utf8').digest('hex');
  return `sha256=${hex}`;
}
