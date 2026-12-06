// B3 (MVP H8) schedule blocks service. PrismaClient injected.
import { Injectable } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { EquipmentBlockCreate, StudioBlockCreate } from './blocks.dto';

export interface StudioBlockView {
  id: string;
  studioId: string;
  startsAt: string;
  endsAt: string;
  reason: string | null;
  createdBy: string | null;
  createdAt: string;
}

export interface EquipmentBlockView {
  id: string;
  equipmentId: string;
  quantity: number;
  startsAt: string;
  endsAt: string;
  reason: string | null;
  createdBy: string | null;
  createdAt: string;
}

export interface BlockRangeFilter {
  studioId?: string;
  equipmentId?: string;
  from?: Date;
  to?: Date;
}

function toStudioBlockView(b: { id: string; studioId: string; startsAt: Date; endsAt: Date; reason: string | null; createdBy: string | null; createdAt: Date }): StudioBlockView {
  return {
    id: b.id,
    studioId: b.studioId,
    startsAt: b.startsAt.toISOString(),
    endsAt: b.endsAt.toISOString(),
    reason: b.reason,
    createdBy: b.createdBy,
    createdAt: b.createdAt.toISOString(),
  };
}

function toEquipmentBlockView(b: { id: string; equipmentId: string; quantity: number; startsAt: Date; endsAt: Date; reason: string | null; createdBy: string | null; createdAt: Date }): EquipmentBlockView {
  return {
    id: b.id,
    equipmentId: b.equipmentId,
    quantity: b.quantity,
    startsAt: b.startsAt.toISOString(),
    endsAt: b.endsAt.toISOString(),
    reason: b.reason,
    createdBy: b.createdBy,
    createdAt: b.createdAt.toISOString(),
  };
}

@Injectable()
export class BlocksService {
  constructor(private readonly prisma: PrismaClient) {}

  async createStudioBlock(input: StudioBlockCreate, createdBy: string): Promise<StudioBlockView> {
    const row = await this.prisma.studioBlock.create({
      data: {
        id: randomUUID(),
        studioId: input.studioId,
        startsAt: input.startsAt,
        endsAt: input.endsAt,
        reason: input.reason ?? null,
        createdBy,
      },
    });
    return toStudioBlockView(row);
  }

  async listStudioBlocks(filter: BlockRangeFilter): Promise<StudioBlockView[]> {
    const where: Prisma.StudioBlockWhereInput = {};
    if (filter.studioId !== undefined) where.studioId = filter.studioId;
    const range = this.overlapRange(filter);
    if (range) Object.assign(where, range);
    const rows = await this.prisma.studioBlock.findMany({ where, orderBy: { startsAt: 'asc' } });
    return rows.map(toStudioBlockView);
  }

  async deleteStudioBlock(id: string): Promise<boolean> {
    const result = await this.prisma.studioBlock.deleteMany({ where: { id } });
    return result.count > 0;
  }

  async createEquipmentBlock(input: EquipmentBlockCreate, createdBy: string): Promise<EquipmentBlockView> {
    const row = await this.prisma.equipmentBlock.create({
      data: {
        id: randomUUID(),
        equipmentId: input.equipmentId,
        quantity: input.quantity,
        startsAt: input.startsAt,
        endsAt: input.endsAt,
        reason: input.reason ?? null,
        createdBy,
      },
    });
    return toEquipmentBlockView(row);
  }

  async listEquipmentBlocks(filter: BlockRangeFilter): Promise<EquipmentBlockView[]> {
    const where: Prisma.EquipmentBlockWhereInput = {};
    if (filter.equipmentId !== undefined) where.equipmentId = filter.equipmentId;
    const range = this.overlapRange(filter);
    if (range) Object.assign(where, range);
    const rows = await this.prisma.equipmentBlock.findMany({ where, orderBy: { startsAt: 'asc' } });
    return rows.map(toEquipmentBlockView);
  }

  async deleteEquipmentBlock(id: string): Promise<boolean> {
    const result = await this.prisma.equipmentBlock.deleteMany({ where: { id } });
    return result.count > 0;
  }

  // Overlap [from, to): block ends after `from`, starts before `to`.
  private overlapRange(filter: BlockRangeFilter): Prisma.StudioBlockWhereInput | null {
    const range: Prisma.StudioBlockWhereInput = {};
    if (filter.from !== undefined) range.endsAt = { gt: filter.from };
    if (filter.to !== undefined) range.startsAt = { lt: filter.to };
    return Object.keys(range).length > 0 ? range : null;
  }
}
