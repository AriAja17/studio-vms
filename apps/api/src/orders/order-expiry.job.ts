// A8 (MVP H5): in-process expiry sweeper. Every 60s flip overdue
// PENDING_PAYMENT orders -> EXPIRED (+ child, HELD reservations). Swallows /
// logs sanitized errors; never crashes the process. unref() so it doesn't
// keep the event loop alive. Lazy per-read expiry still applies independently.
import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { OrdersService } from './orders.service';

export const ORDER_EXPIRY_INTERVAL_MS = 60_000;

@Injectable()
export class OrderExpiryJob implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(OrderExpiryJob.name);
  private interval?: NodeJS.Timeout;

  constructor(private readonly orders: OrdersService) {}

  onModuleInit(): void {
    this.interval = setInterval(() => {
      void this.tick();
    }, ORDER_EXPIRY_INTERVAL_MS);
    this.interval.unref();
  }

  async tick(): Promise<void> {
    try {
      await this.orders.expireOverdueOrders(new Date());
    } catch (err) {
      // Sanitized: stable message only, no payload/secret details.
      const message = err instanceof Error ? err.message : String(err);
      this.logger.error(`Order expiry tick failed: ${message}`);
    }
  }

  onModuleDestroy(): void {
    if (this.interval) {
      clearInterval(this.interval);
      this.interval = undefined;
    }
  }
}
