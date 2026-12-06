// A6 (MVP H3) availability service. Pure read-only checks against
// resource_reservations; no writes. Time rules per WF-22:
//   - start >= now + 2h (START_TOO_SOON)
//   - local total seconds-of-day (incl. seconds + milliseconds) aligned to
//     studio.startGranularityMinutes * 60; off-boundary seconds/ms rejected
//   - session [start,end) inside same-day operating hours [opensAt, closesAt)
//   - studio conflict: active HELD/CONFIRMED STUDIO reservation whose blocked
//     range [startsAt, endsAt + 2h) overlaps requested [start, end + 2h)
//   - equipment stock by overlap [start,end): sum(quantity) + requested
//     <= totalQuantity per equipment
import { Inject, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { Prisma, PrismaClient, ReservationStatus, StudioOperatingHour } from '@prisma/client';
import { EquipmentRequest } from './availability.dto';
import {
  appTimeZone,
  hourMinuteToSeconds,
  isUuidFormat,
  localParts,
  parseIsoDateTimeWithOffset,
  utcHourMinute,
} from './time';

// Clean injectable clock token; tests can provide { provide: CLOCK, ... }.
export const CLOCK = 'CLOCK';
export type Clock = () => Date;

export const STUDIO_BUFFER_MINUTES = 120; // 2h studio buffer (WF-07)
export const START_MIN_LEAD_MINUTES = 120; // start >= now + 2h
export const ACTIVE_RESERVATION_STATUSES: ReservationStatus[] = ['HELD', 'CONFIRMED'];

export type AvailabilityReason =
  | 'START_TOO_SOON'
  | 'INVALID_START_GRANULARITY'
  | 'OUTSIDE_OPERATING_HOURS'
  | 'STUDIO_CONFLICT'
  | 'STUDIO_BLOCKED'
  | 'EQUIPMENT_UNAVAILABLE';

export interface AvailabilityInput {
  studioId: string;
  startsAt: Date;
  durationHours: number; // positive integer <= 24 (validated earlier)
  equipment: EquipmentRequest[];
}

export interface EquipmentAvailability {
  equipmentId: string;
  requested: number;
  available: number; // totalQuantity - used - requested, min 0
}

export interface AvailabilityResult {
  available: boolean;
  reasons: AvailabilityReason[];
  studioId: string;
  startsAt: Date;
  endsAt: Date;
  equipment: EquipmentAvailability[];
}

function notFound(message: string): NotFoundException {
  return new NotFoundException({ code: 'NOT_FOUND', message });
}

// Merge duplicate equipment entries; one combined request per equipment.
export function mergeEquipmentRequests(equipment: EquipmentRequest[]): EquipmentRequest[] {
  const quantities = new Map<string, number>();
  const order: string[] = [];
  for (const entry of equipment) {
    if (!quantities.has(entry.equipmentId)) order.push(entry.equipmentId);
    quantities.set(entry.equipmentId, (quantities.get(entry.equipmentId) ?? 0) + entry.quantity);
  }
  return order.map((equipmentId) => ({ equipmentId, quantity: quantities.get(equipmentId) ?? 0 }));
}

// Session [start,end) must fit inside same-day hours [opensAt, closesAt).
export function isWithinOperatingHours(
  hours: StudioOperatingHour[],
  startsAt: Date,
  endsAt: Date,
  timeZone: string,
): boolean {
  const startLocal = localParts(startsAt, timeZone);
  const row = hours.find((h) => h.dayOfWeek === startLocal.dayOfWeek);
  if (!row) return false; // no operating-hours row for this local day

  const opensSec = hourMinuteToSeconds(utcHourMinute(row.opensAt));
  const closesSec = hourMinuteToSeconds(utcHourMinute(row.closesAt));

  const startSecOfDay =
    startLocal.hour * 3600 +
    startLocal.minute * 60 +
    startsAt.getUTCSeconds() +
    startsAt.getUTCMilliseconds() / 1000;
  if (startSecOfDay < opensSec) return false;

  const endLocal = localParts(endsAt, timeZone);
  // hours never cross midnight; session must end on the same local day
  if (
    endLocal.year !== startLocal.year ||
    endLocal.month !== startLocal.month ||
    endLocal.day !== startLocal.day
  ) {
    return false;
  }
  const endSecOfDay =
    endLocal.hour * 3600 + endLocal.minute * 60 + endsAt.getUTCSeconds() + endsAt.getUTCMilliseconds() / 1000;
  if (endSecOfDay > closesSec) return false;

  return true;
}

@Injectable()
export class AvailabilityService {
  constructor(
    // Accepts a full PrismaClient or a transaction client (A7 uses `new AvailabilityService(tx)`).
    private readonly prisma: PrismaClient | Prisma.TransactionClient,
    @Optional() @Inject(CLOCK) private readonly clock?: Clock,
  ) {}

  protected now(): Date {
    // deterministic test override; otherwise injected CLOCK; otherwise real time
    const override = process.env.AVAILABILITY_NOW;
    if (typeof override === 'string' && override.trim().length > 0) {
      const parsed = parseIsoDateTimeWithOffset(override.trim());
      if (parsed !== null) return parsed;
    }
    const clock = this.clock;
    return clock ? clock() : new Date();
  }

  async checkStudioAvailability(input: AvailabilityInput): Promise<AvailabilityResult> {
    const { studioId, startsAt, durationHours } = input;
    const timeZone = appTimeZone();
    const now = this.now();
    const endsAt = new Date(startsAt.getTime() + durationHours * 3_600_000);

    // missing studio or not ACTIVE -> 404 NOT_FOUND
    const studio = await this.prisma.studio.findUnique({
      where: { id: studioId },
      include: { operatingHours: true },
    });
    if (!studio || studio.status !== 'ACTIVE') throw notFound('Studio not found.');

    const equipment = mergeEquipmentRequests(input.equipment ?? []);

    // load each equipment; missing or inactive -> 404 NOT_FOUND
    const equipmentIds = equipment.map((e) => e.equipmentId);
    const equipmentRows = equipmentIds.length
      ? await this.prisma.equipment.findMany({ where: { id: { in: equipmentIds } } })
      : [];
    const equipmentById = new Map(equipmentRows.map((row) => [row.id, row]));
    for (const req of equipment) {
      const row = equipmentById.get(req.equipmentId);
      if (!row || row.status !== 'ACTIVE') throw notFound('Equipment not found.');
    }

    const reasons: AvailabilityReason[] = [];

    // START_TOO_SOON: startsAt < now + 2h
    if (startsAt.getTime() < now.getTime() + START_MIN_LEAD_MINUTES * 60_000) reasons.push('START_TOO_SOON');

    // INVALID_START_GRANULARITY: not on the granularity boundary. Local total
    // seconds-of-day (incl. seconds + milliseconds) must be a multiple of
    // granularity * 60; non-zero seconds/ms off-boundary are rejected.
    const startLocal = localParts(startsAt, timeZone);
    const granularity = studio.startGranularityMinutes > 0 ? studio.startGranularityMinutes : 1;
    const startSecOfDay =
      startLocal.hour * 3600 +
      startLocal.minute * 60 +
      startsAt.getUTCSeconds() +
      startsAt.getUTCMilliseconds() / 1000;
    if (startSecOfDay % (granularity * 60) !== 0) reasons.push('INVALID_START_GRANULARITY');

    // OUTSIDE_OPERATING_HOURS
    if (!isWithinOperatingHours(studio.operatingHours, startsAt, endsAt, timeZone)) {
      reasons.push('OUTSIDE_OPERATING_HOURS');
    }

    // STUDIO_CONFLICT: blocked range [startsAt, endsAt + 2h) overlap
    const bufferMs = STUDIO_BUFFER_MINUTES * 60_000;
    const reqBlockedStart = startsAt.getTime();
    const reqBlockedEnd = endsAt.getTime() + bufferMs;
    const studioCandidates = await this.prisma.resourceReservation.findMany({
      where: {
        resourceType: 'STUDIO',
        studioId,
        status: { in: ACTIVE_RESERVATION_STATUSES },
        startsAt: { lt: new Date(reqBlockedEnd) },
        endsAt: { gt: new Date(reqBlockedStart - bufferMs) },
      },
    });
    const studioConflict = studioCandidates.some((r) => {
      // filter precisely in JS on blocked range [startsAt, endsAt + 2h)
      if (r.resourceType !== 'STUDIO' || r.studioId !== studioId) return false;
      if (!ACTIVE_RESERVATION_STATUSES.includes(r.status)) return false;
      const blockedStart = r.startsAt.getTime();
      const blockedEnd = r.endsAt.getTime() + bufferMs;
      return blockedStart < reqBlockedEnd && blockedEnd > reqBlockedStart;
    });
    if (studioConflict) reasons.push('STUDIO_CONFLICT');

    // STUDIO_BLOCKED (B3): manager schedule block overlapping requested BLOCKED
    // range [start, end + 2h) -> STUDIO_BLOCKED.
    if (await this.studioBlockOverlaps(studioId, reqBlockedStart, reqBlockedEnd)) {
      reasons.push('STUDIO_BLOCKED');
    }

    // EQUIPMENT stock by overlap [start,end)
    const equipmentAvailability: EquipmentAvailability[] = [];
    if (equipment.length > 0) {
      const overlapping = await this.prisma.resourceReservation.findMany({
        where: {
          resourceType: 'EQUIPMENT',
          equipmentId: { in: equipmentIds },
          status: { in: ACTIVE_RESERVATION_STATUSES },
          startsAt: { lt: endsAt },
          endsAt: { gt: startsAt },
        },
      });
      const usedByEquipment = new Map<string, number>();
      for (const r of overlapping) {
        // filter precisely in JS on [start,end)
        if (r.resourceType !== 'EQUIPMENT' || !r.equipmentId) continue;
        if (!ACTIVE_RESERVATION_STATUSES.includes(r.status)) continue;
        if (!equipmentIds.includes(r.equipmentId)) continue;
        if (r.startsAt.getTime() < endsAt.getTime() && r.endsAt.getTime() > startsAt.getTime()) {
          usedByEquipment.set(r.equipmentId, (usedByEquipment.get(r.equipmentId) ?? 0) + (r.quantity ?? 0));
        }
      }
      // Equipment blocks (B3): manager schedule blocks reduce stock by `quantity`
      // for blocks overlapping [start,end).
      const blockedByEquipment = await this.equipmentBlocksOverlapping(equipmentIds, startsAt, endsAt);
      for (const req of equipment) {
        const total = equipmentById.get(req.equipmentId)?.totalQuantity ?? 0;
        const used = usedByEquipment.get(req.equipmentId) ?? 0;
        const blocked = blockedByEquipment.get(req.equipmentId) ?? 0;
        const available = Math.max(0, total - used - blocked - req.quantity);
        equipmentAvailability.push({ equipmentId: req.equipmentId, requested: req.quantity, available });
        if (used + blocked + req.quantity > total) reasons.push('EQUIPMENT_UNAVAILABLE');
      }
    }

    return {
      available: reasons.length === 0,
      reasons,
      studioId,
      startsAt,
      endsAt,
      equipment: equipmentAvailability,
    };
  }

  // B3: any studio block overlapping [reqBlockedStart, reqBlockedEnd).
  private async studioBlockOverlaps(studioId: string, reqBlockedStart: number, reqBlockedEnd: number): Promise<boolean> {
    const studioBlock = (this.prisma as { studioBlock?: { findMany: (args: unknown) => Promise<Array<{ startsAt: Date; endsAt: Date }>> } }).studioBlock;
    if (!studioBlock || typeof studioBlock.findMany !== 'function') return false;
    const blocks = await studioBlock.findMany({
      where: {
        studioId,
        startsAt: { lt: new Date(reqBlockedEnd) },
        endsAt: { gt: new Date(reqBlockedStart) },
      },
    });
    return blocks.some((b) => b.startsAt.getTime() < reqBlockedEnd && b.endsAt.getTime() > reqBlockedStart);
  }

  // B3: sum quantity of equipment blocks overlapping [startsAt, endsAt) per equipment.
  private async equipmentBlocksOverlapping(equipmentIds: string[], startsAt: Date, endsAt: Date): Promise<Map<string, number>> {
    const result = new Map<string, number>();
    if (equipmentIds.length === 0) return result;
    const equipmentBlock = (this.prisma as { equipmentBlock?: { findMany: (args: unknown) => Promise<Array<{ equipmentId: string; quantity: number; startsAt: Date; endsAt: Date }>> } }).equipmentBlock;
    if (!equipmentBlock || typeof equipmentBlock.findMany !== 'function') return result;
    const blocks = await equipmentBlock.findMany({
      where: {
        equipmentId: { in: equipmentIds },
        startsAt: { lt: endsAt },
        endsAt: { gt: startsAt },
      },
    });
    for (const b of blocks) {
      if (!equipmentIds.includes(b.equipmentId)) continue;
      if (b.startsAt.getTime() < endsAt.getTime() && b.endsAt.getTime() > startsAt.getTime()) {
        result.set(b.equipmentId, (result.get(b.equipmentId) ?? 0) + (b.quantity ?? 0));
      }
    }
    return result;
  }
}

// `@Param('id')` uuid-format guard used by controllers before hitting Prisma.
export { isUuidFormat };
