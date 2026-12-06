// A6 (MVP H3) pricing service. Preview-only quote (WF-22): nothing is persisted
// (no price_snapshots / orders / child_bookings in H3). Money as BigInt
// internally, string in JSON. Reuses AvailabilityService (same rules).
// `computeQuote` is a pure computation exported separately so H4 can persist a
// PriceSnapshot later.
import { BadRequestException, Injectable, InternalServerErrorException } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import {
  AvailabilityInput,
  AvailabilityReason,
  AvailabilityService,
  mergeEquipmentRequests,
} from '../availability/availability.service';

export const CURRENCY = 'IDR';
export const DEFAULT_DP_FIXED_AMOUNT = 50000n;
export const DP_CONFIG_INVALID = 'DP_CONFIG_INVALID';
export const STUDIO_RATE_NOT_CONFIGURED = 'STUDIO_RATE_NOT_CONFIGURED';
export const EQUIPMENT_RATE_NOT_CONFIGURED = 'EQUIPMENT_RATE_NOT_CONFIGURED';

export type QuoteLineType = 'STUDIO' | 'EQUIPMENT';

export interface QuoteLine {
  lineType: QuoteLineType;
  sourceId: string;
  description: string;
  quantity: number;
  unitPrice: string; // BigInt as string
  lineAmount: string; // BigInt as string
}

export interface Quote {
  studioId: string;
  startsAt: string; // ISO-8601
  endsAt: string; // ISO-8601
  durationHours: number;
  currency: string;
  studioSubtotal: string;
  equipmentSubtotal: string;
  total: string;
  dpAmount: string;
  available: boolean;
  reasons: AvailabilityReason[];
  lines: QuoteLine[];
}

export interface ComputeQuoteEquipment {
  equipmentId: string;
  name: string;
  quantity: number;
  rate: bigint; // required, integer >= 0
}

export interface ComputeQuoteInput {
  studioId: string;
  studioName: string;
  hourlyRate: bigint; // required, integer >= 0
  durationHours: number; // positive integer
  startsAt: Date;
  endsAt: Date;
  equipment: ComputeQuoteEquipment[];
  dpFixedAmount: bigint; // non-negative integer
  available: boolean;
  reasons: AvailabilityReason[];
  currency?: string;
}

// Pure money computation. BigInt internally; string output.
export function computeQuote(input: ComputeQuoteInput): Quote {
  const duration = BigInt(input.durationHours);
  const studioSubtotal = input.hourlyRate * duration;
  const studioLineAmount = studioSubtotal;

  const lines: QuoteLine[] = [
    {
      lineType: 'STUDIO',
      sourceId: input.studioId,
      description: input.studioName,
      quantity: input.durationHours,
      unitPrice: input.hourlyRate.toString(),
      lineAmount: studioLineAmount.toString(),
    },
  ];

  let equipmentSubtotal = 0n;
  for (const item of input.equipment) {
    const lineAmount = item.rate * BigInt(item.quantity) * duration;
    equipmentSubtotal += lineAmount;
    lines.push({
      lineType: 'EQUIPMENT',
      sourceId: item.equipmentId,
      description: item.name,
      quantity: item.quantity,
      unitPrice: item.rate.toString(),
      lineAmount: lineAmount.toString(),
    });
  }

  const total = studioSubtotal + equipmentSubtotal;
  const dpAmount = input.dpFixedAmount < total ? input.dpFixedAmount : total;

  return {
    studioId: input.studioId,
    startsAt: input.startsAt.toISOString(),
    endsAt: input.endsAt.toISOString(),
    durationHours: input.durationHours,
    currency: input.currency ?? CURRENCY,
    studioSubtotal: studioSubtotal.toString(),
    equipmentSubtotal: equipmentSubtotal.toString(),
    total: total.toString(),
    dpAmount: dpAmount.toString(),
    available: input.available,
    reasons: [...input.reasons],
    lines,
  };
}

// DP_FIXED_AMOUNT = Number(env ?? 50000); not a non-negative integer -> DP_CONFIG_INVALID.
// Unset env -> documented default 50000. Empty/whitespace-only value -> DP_CONFIG_INVALID.
export function readDpFixedAmount(env: NodeJS.ProcessEnv = process.env): bigint {
  const rawEnv: unknown = env.DP_FIXED_AMOUNT ?? 50000;
  const invalid = (): never => {
    throw new InternalServerErrorException({
      code: DP_CONFIG_INVALID,
      message: 'DP_FIXED_AMOUNT must be a non-negative integer.',
    });
  };
  if (typeof rawEnv === 'string' && rawEnv.trim().length === 0) invalid();
  const parsed = Number(rawEnv);
  if (!Number.isSafeInteger(parsed) || parsed < 0) invalid();
  return BigInt(parsed);
}

@Injectable()
export class PricingService {
  // A7 (MVP H4): expose the pure computation on the service for callers that
  // run availability separately (e.g. inside an atomic booking transaction).
  static computeQuote(input: ComputeQuoteInput): Quote {
    return computeQuote(input);
  }

  constructor(
    private readonly prisma: PrismaClient,
    private readonly availability: AvailabilityService,
  ) {}

  async buildQuote(input: AvailabilityInput): Promise<Quote> {
    const availability = await this.availability.checkStudioAvailability(input);

    const studio = await this.prisma.studio.findUniqueOrThrow({ where: { id: input.studioId } });
    if (studio.hourlyRate === null) {
      throw new BadRequestException({
        code: STUDIO_RATE_NOT_CONFIGURED,
        message: 'Studio hourly rate is not configured.',
      });
    }

    const merged = mergeEquipmentRequests(input.equipment ?? []);
    const equipmentIds = merged.map((e) => e.equipmentId);
    const equipmentRows = equipmentIds.length
      ? await this.prisma.equipment.findMany({ where: { id: { in: equipmentIds } } })
      : [];
    const equipmentById = new Map(equipmentRows.map((row) => [row.id, row]));

    const quoteEquipment: ComputeQuoteEquipment[] = merged.map((req) => {
      const row = equipmentById.get(req.equipmentId);
      if (!row || row.rate === null) {
        throw new BadRequestException({
          code: EQUIPMENT_RATE_NOT_CONFIGURED,
          message: 'Equipment rate is not configured.',
        });
      }
      return { equipmentId: row.id, name: row.name, quantity: req.quantity, rate: row.rate };
    });

    return computeQuote({
      studioId: input.studioId,
      studioName: studio.name,
      hourlyRate: studio.hourlyRate,
      durationHours: input.durationHours,
      startsAt: availability.startsAt,
      endsAt: availability.endsAt,
      equipment: quoteEquipment,
      dpFixedAmount: readDpFixedAmount(),
      available: availability.available,
      reasons: availability.reasons,
    });
  }
}
