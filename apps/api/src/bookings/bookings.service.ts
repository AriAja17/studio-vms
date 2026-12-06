// A9 (MVP H6): customer booking view + cancel; staff operational list;
// staff status transitions. Money BigInt internally, string in JSON.
// Cancellation is atomic in `prisma.$transaction` with `SELECT ... FOR UPDATE`
// on child_bookings + orders. Cancel note rule at the 24h boundary:
// `hoursUntil >= 24h` -> DP credit note; `< 24h` -> DP forfeit (no ledger).
// Status sync: CHECKED_IN/COMPLETED on child booking + related order;
// reservations untouched for CHECKED_IN, kept CONFIRMED for COMPLETED.
// No customer personal data in the view model.
import { Inject, Injectable, Optional } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { CLOCK, Clock } from '../availability/availability.service';
import { isUuidFormat } from '../availability/time';
import { HttpError } from '../common/http-error';
import { readDpFixedAmount } from '../pricing/pricing.service';
import { BookingListFilter, BookingStatusTransition } from './bookings.dto';

export const CANCEL_NOTE_CREDIT = 'DP menjadi kredit (dicatat manual, tanpa ledger)';
export const CANCEL_NOTE_FORFEIT = 'DP hangus';
/** Cancellation cutoff: exactly 24h before startsAt -> credit; below -> forfeit. */
export const CANCEL_CUTOFF_MS = 24 * 3_600_000;

export const BOOKING_CANCELLABLE_STATUSES = ['PENDING_PAYMENT', 'CONFIRMED'] as const;

export const PERMISSION_BOOKING_CANCEL_MANAGE = 'booking:cancel:manage';
export const PERMISSION_BOOKING_READ_OPERATIONAL = 'booking:read-operational';

/** Viewer for getForViewer. canReadOperational = `booking:read-operational`. */
export interface BookingViewer {
  id: string;
  canReadOperational?: boolean;
}

/** Viewer for cancel. canCancelManage = `booking:cancel:manage`. */
export interface CancelViewer {
  id: string;
  canCancelManage?: boolean;
}

export interface BookingView {
  bookingId: string;
  orderId: string;
  orderStatus: string;
  studioId: string;
  studioName: string;
  startsAt: string;
  endsAt: string;
  durationHours: string | null;
  status: string;
  totalAmount: string;
  dpAmount: string;
  cancelledAt: string | null;
  cancelNote: string | null;
}

export interface CancelBookingResult extends BookingView {
  note: string;
}

interface ChildBookingRow {
  id: string;
  orderId: string;
  studioId: string;
  startsAt: Date;
  endsAt: Date;
  durationHours: Prisma.Decimal | null;
  status: string;
  cancelledAt: Date | null;
  cancelNote: string | null;
  activePriceSnapshotId: string | null;
}

interface OrderRow {
  id: string;
  customerId: string;
  status: string;
}

// --- date range filter -------------------------------------------------------

const DAY_MS = 86_400_000;

function dayStartUtc(date: string): number {
  const [year, month, day] = date.split('-').map(Number);
  return Date.UTC(year, month - 1, day, 0, 0, 0, 0);
}

function startsAtRange(filter: BookingListFilter): { gte?: Date; lt?: Date } {
  let gteMs: number | null = null;
  let ltMs: number | null = null;
  const applyDay = (date: string, lower: boolean): void => {
    const start = dayStartUtc(date);
    if (lower) {
      gteMs = gteMs === null ? start : Math.max(gteMs, start);
    } else {
      const next = start + DAY_MS;
      ltMs = ltMs === null ? next : Math.min(ltMs, next);
    }
  };
  if (filter.date !== undefined) {
    applyDay(filter.date, true);
    applyDay(filter.date, false);
  }
  if (filter.from !== undefined) applyDay(filter.from, true);
  if (filter.to !== undefined) applyDay(filter.to, false);
  const range: { gte?: Date; lt?: Date } = {};
  if (gteMs !== null) range.gte = new Date(gteMs);
  if (ltMs !== null) range.lt = new Date(ltMs);
  return range;
}

@Injectable()
export class BookingsService {
  constructor(
    private readonly prisma: PrismaClient,
    @Optional() @Inject(CLOCK) private readonly clock?: Clock,
  ) {}

  now(): Date {
    return this.clock ? this.clock() : new Date();
  }

  // Customer's own bookings; orders.customerId = customerId. Filter on child status + startsAt.
  async listMine(customerId: string, filter: BookingListFilter = {}): Promise<BookingView[]> {
    const orders = await this.prisma.order.findMany({ where: { customerId }, select: { id: true } });
    const orderIds = orders.map((o) => o.id);
    if (orderIds.length === 0) return [];
    const children = await this.prisma.childBooking.findMany({
      where: { orderId: { in: orderIds }, ...this.childFilter(filter) },
      orderBy: { startsAt: 'asc' },
    });
    return this.toViews(children);
  }

  // Operational list over all bookings. Filter on child status + startsAt.
  async listOperational(filter: BookingListFilter = {}): Promise<BookingView[]> {
    const children = await this.prisma.childBooking.findMany({
      where: this.childFilter(filter),
      orderBy: { startsAt: 'asc' },
    });
    return this.toViews(children);
  }

  async getForViewer(bookingId: string, viewer: BookingViewer): Promise<BookingView> {
    if (!isUuidFormat(bookingId)) throw notFound();
    const child = await this.prisma.childBooking.findUnique({ where: { id: bookingId } });
    if (!child) throw notFound();
    const order = await this.prisma.order.findUnique({ where: { id: child.orderId }, select: { id: true, customerId: true, status: true } });
    if (!order) throw notFound();
    const isOwner = order.customerId === viewer.id;
    if (!isOwner && !viewer.canReadOperational) throw forbidden();
    const [view] = await this.toViews([child as ChildBookingRow], order);
    return view;
  }

  // Cancel a booking atomically. Owner or `booking:cancel:manage`.
  async cancel(bookingId: string, viewer: CancelViewer): Promise<CancelBookingResult> {
    if (!isUuidFormat(bookingId)) throw notFound();
    const now = this.now();

    return this.prisma.$transaction(async (tx) => {
      // Lock booking + order (SELECT ... FOR UPDATE).
      const bookingRows = await tx.$queryRaw<Array<RawBookingRow>>(
        Prisma.sql`SELECT id, order_id, studio_id, starts_at, ends_at, duration_hours, status, cancelled_at, cancel_note, active_price_snapshot_id FROM child_bookings WHERE id = ${bookingId}::uuid FOR UPDATE`,
      );
      const booking = bookingRows[0];
      if (!booking) throw notFound();

      const orderRows = await tx.$queryRaw<Array<RawOrderRow>>(
        Prisma.sql`SELECT id, customer_id, status FROM orders WHERE id = ${booking.order_id}::uuid FOR UPDATE`,
      );
      const order = orderRows[0];
      if (!order) throw notFound();

      const isOwner = order.customer_id === viewer.id;
      if (!isOwner && !viewer.canCancelManage) throw forbidden();

      // Status must be PENDING_PAYMENT or CONFIRMED.
      if (!(BOOKING_CANCELLABLE_STATUSES as readonly string[]).includes(booking.status)) {
        throw new HttpError(409, 'BOOKING_NOT_CANCELLABLE', 'Booking cannot be cancelled in its current status.');
      }
      // Already started (startsAt <= now) -> 409.
      const startsAtMs = new Date(booking.starts_at).getTime();
      if (startsAtMs <= now.getTime()) {
        throw new HttpError(409, 'BOOKING_ALREADY_STARTED', 'Booking has already started.');
      }

      // Cancel note rule at the 24h boundary (no ledger).
      const hoursUntilMs = startsAtMs - now.getTime();
      const note = hoursUntilMs >= CANCEL_CUTOFF_MS ? CANCEL_NOTE_CREDIT : CANCEL_NOTE_FORFEIT;

      const cancelledAt = now;
      await tx.childBooking.update({
        where: { id: booking.id },
        data: { status: 'CANCELLED', cancelledAt, cancelNote: note },
      });
      await tx.order.update({ where: { id: order.id }, data: { status: 'CANCELLED' } });
      await tx.resourceReservation.updateMany({
        where: { orderId: order.id, status: { in: ['HELD', 'CONFIRMED'] } },
        data: { status: 'CANCELLED' },
      });

      const updated: ChildBookingRow = {
        id: booking.id,
        orderId: order.id,
        studioId: booking.studio_id,
        startsAt: new Date(booking.starts_at),
        endsAt: new Date(booking.ends_at),
        durationHours: booking.duration_hours === null ? null : new Prisma.Decimal(booking.duration_hours.toString()),
        status: 'CANCELLED',
        cancelledAt,
        cancelNote: note,
        activePriceSnapshotId: booking.active_price_snapshot_id,
      };
      const orderView: OrderRow = { id: order.id, customerId: order.customer_id, status: 'CANCELLED' };
      const view = await this.buildView(tx, updated, orderView);
      return { ...view, note };
    });
  }

  // Staff status transitions: CONFIRMED -> CHECKED_IN; CHECKED_IN -> COMPLETED.
  // Anything else (incl. unknown current status) -> 409 INVALID_STATUS_TRANSITION.
  async updateStatus(bookingId: string, target: BookingStatusTransition): Promise<BookingView> {
    if (!isUuidFormat(bookingId)) throw notFound();

    return this.prisma.$transaction(async (tx) => {
      const bookingRows = await tx.$queryRaw<Array<RawBookingRow>>(
        Prisma.sql`SELECT id, order_id, studio_id, starts_at, ends_at, duration_hours, status, cancelled_at, cancel_note, active_price_snapshot_id FROM child_bookings WHERE id = ${bookingId}::uuid FOR UPDATE`,
      );
      const booking = bookingRows[0];
      if (!booking) throw notFound();

      const current = booking.status;
      const valid =
        (current === 'CONFIRMED' && target === 'CHECKED_IN') ||
        (current === 'CHECKED_IN' && target === 'COMPLETED');
      if (!valid) throw new HttpError(409, 'INVALID_STATUS_TRANSITION', 'Invalid booking status transition.');

      const orderRows = await tx.$queryRaw<Array<RawOrderRow>>(
        Prisma.sql`SELECT id, customer_id, status FROM orders WHERE id = ${booking.order_id}::uuid FOR UPDATE`,
      );
      const order = orderRows[0];
      if (!order) throw notFound();

      await tx.childBooking.update({ where: { id: booking.id }, data: { status: target } });
      await tx.order.update({ where: { id: order.id }, data: { status: target } });
      // CHECKED_IN: nothing on reservations. COMPLETED: reservations stay CONFIRMED.

      const updated: ChildBookingRow = {
        id: booking.id,
        orderId: order.id,
        studioId: booking.studio_id,
        startsAt: new Date(booking.starts_at),
        endsAt: new Date(booking.ends_at),
        durationHours: booking.duration_hours === null ? null : new Prisma.Decimal(booking.duration_hours.toString()),
        status: target,
        cancelledAt: booking.cancelled_at === null ? null : new Date(booking.cancelled_at),
        cancelNote: booking.cancel_note,
        activePriceSnapshotId: booking.active_price_snapshot_id,
      };
      const orderView: OrderRow = { id: order.id, customerId: order.customer_id, status: target };
      return this.buildView(tx, updated, orderView);
    });
  }

  // --- view construction ------------------------------------------------------

  private childFilter(filter: BookingListFilter): Prisma.ChildBookingWhereInput {
    const range = startsAtRange(filter);
    const where: Prisma.ChildBookingWhereInput = {};
    if (filter.status !== undefined) where.status = filter.status;
    if (range.gte !== undefined || range.lt !== undefined) {
      where.startsAt = { ...(range.gte ? { gte: range.gte } : {}), ...(range.lt ? { lt: range.lt } : {}) };
    }
    return where;
  }

  private async toViews(children: ChildBookingRow[], knownOrder?: OrderRow): Promise<BookingView[]> {
    if (children.length === 0) return [];
    const client = this.prisma;
    return this.toViewsOn(client, children, knownOrder);
  }

  private async toViewsOn(
    db: PrismaClient | Prisma.TransactionClient,
    children: ChildBookingRow[],
    knownOrder?: OrderRow,
  ): Promise<BookingView[]> {
    const orderIds = [...new Set(children.map((c) => c.orderId))];
    const orders = knownOrder && orderIds.length === 1 && orderIds[0] === knownOrder.id
      ? [knownOrder]
      : await db.order.findMany({ where: { id: { in: orderIds } }, select: { id: true, customerId: true, status: true } });
    const orderById = new Map(orders.map((o) => [o.id, o]));

    const studioIds = [...new Set(children.map((c) => c.studioId))];
    const studios = await db.studio.findMany({ where: { id: { in: studioIds } }, select: { id: true, name: true } });
    const studioById = new Map(studios.map((s) => [s.id, s]));

    const snapshotIds = children.map((c) => c.activePriceSnapshotId).filter((id): id is string => id !== null);
    const snapshots = snapshotIds.length
      ? await db.priceSnapshot.findMany({ where: { id: { in: [...new Set(snapshotIds)] } }, select: { id: true, totalAmount: true } })
      : [];
    const snapshotById = new Map(snapshots.map((s) => [s.id, s]));

    const dpFixedAmount = readDpFixedAmount();

    return children.map((c) => {
      const order = orderById.get(c.orderId);
      const studio = studioById.get(c.studioId);
      const totalAmount = c.activePriceSnapshotId ? (snapshotById.get(c.activePriceSnapshotId)?.totalAmount ?? 0n) : 0n;
      const dpAmount = dpFixedAmount < totalAmount ? dpFixedAmount : totalAmount;
      return {
        bookingId: c.id,
        orderId: c.orderId,
        orderStatus: order?.status ?? '',
        studioId: c.studioId,
        studioName: studio?.name ?? '',
        startsAt: new Date(c.startsAt).toISOString(),
        endsAt: new Date(c.endsAt).toISOString(),
        durationHours: c.durationHours === null ? null : c.durationHours.toString(),
        status: c.status,
        totalAmount: totalAmount.toString(),
        dpAmount: dpAmount.toString(),
        cancelledAt: c.cancelledAt === null ? null : new Date(c.cancelledAt).toISOString(),
        cancelNote: c.cancelNote,
      };
    });
  }

  private async buildView(db: Prisma.TransactionClient, child: ChildBookingRow, order: OrderRow): Promise<BookingView> {
    const [view] = await this.toViewsOn(db, [child], order);
    return view;
  }
}

interface RawBookingRow {
  id: string;
  order_id: string;
  studio_id: string;
  starts_at: Date | string;
  ends_at: Date | string;
  duration_hours: string | number | null;
  status: string;
  cancelled_at: Date | string | null;
  cancel_note: string | null;
  active_price_snapshot_id: string | null;
}

interface RawOrderRow {
  id: string;
  customer_id: string;
  status: string;
}

function notFound(): HttpError {
  return new HttpError(404, 'NOT_FOUND', 'Booking not found.');
}

function forbidden(): HttpError {
  return new HttpError(403, 'FORBIDDEN', 'You do not have permission to perform this action.');
}
