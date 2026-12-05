import { TokenPurpose } from './token.service';

// Explicit internal boundary for one-time token delivery (e.g. future email
// adapter). Raw tokens must cross only this interface; they must never be
// returned by account operation results, logged, audited, or exposed over HTTP.
export interface TokenDeliveryMessage {
  purpose: TokenPurpose;
  userId: string;
  email: string;
  rawToken: string;
  expiresAt: Date;
}

export interface TokenDeliveryPort {
  deliver(message: TokenDeliveryMessage): Promise<void> | void;
  /**
   * Optional readiness marker. When false, the adapter is explicitly present
   * but not configured to deliver tokens and operations must fail closed before
   * issuing/creating token state.
   */
  readonly configured?: boolean;
}

export const TOKEN_DELIVERY_NOT_CONFIGURED = 'TOKEN_DELIVERY_NOT_CONFIGURED' as const;

export function assertTokenDeliveryConfigured(
  delivery: TokenDeliveryPort | null | undefined,
): asserts delivery is TokenDeliveryPort {
  if (!delivery || delivery.configured === false) {
    throw new Error(TOKEN_DELIVERY_NOT_CONFIGURED);
  }
}

// Fail-closed: use when the delivery dependency is absent or intentionally not
// wired. Throws a stable error so callers never observe silent token discard.
export class UnconfiguredTokenDelivery implements TokenDeliveryPort {
  readonly configured = false as const;

  async deliver(_message: TokenDeliveryMessage): Promise<void> {
    throw new Error(TOKEN_DELIVERY_NOT_CONFIGURED);
  }
}

// Explicit opt-in for isolated development/test usage ONLY. This adapter
// intentionally does not deliver tokens; it discards them. Never wire this as a
// default/implicit path in application composition.
export class NoopTokenDelivery implements TokenDeliveryPort {
  readonly configured = true as const;

  async deliver(_message: TokenDeliveryMessage): Promise<void> {
    // Intentionally empty. Raw token is not logged or persisted here.
  }
}
