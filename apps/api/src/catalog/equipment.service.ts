// A5 (MVP H2) equipment catalog service. PrismaClient injected.
// rate (BigInt) is serialized to a string in views. Hard delete on remove.
import { Injectable } from '@nestjs/common';
import { Equipment, PrismaClient } from '@prisma/client';
import { EquipmentCreateInput, EquipmentUpdateInput } from './equipment.dto';

export interface EquipmentView {
  id: string;
  name: string;
  totalQuantity: number;
  rentalPriceMethod: string | null;
  rate: string | null;
  status: string;
}

function toEquipmentView(equipment: Equipment): EquipmentView {
  return {
    id: equipment.id,
    name: equipment.name,
    totalQuantity: equipment.totalQuantity,
    rentalPriceMethod: equipment.rentalPriceMethod,
    rate: equipment.rate === null ? null : equipment.rate.toString(),
    status: equipment.status,
  };
}

@Injectable()
export class EquipmentService {
  constructor(private readonly prisma: PrismaClient) {}

  async listActive(): Promise<EquipmentView[]> {
    const rows = await this.prisma.equipment.findMany({ where: { status: 'ACTIVE' } });
    return rows.map(toEquipmentView);
  }

  async listAll(): Promise<EquipmentView[]> {
    const rows = await this.prisma.equipment.findMany();
    return rows.map(toEquipmentView);
  }

  async get(id: string): Promise<EquipmentView | null> {
    const row = await this.prisma.equipment.findUnique({ where: { id } });
    return row ? toEquipmentView(row) : null;
  }

  async create(input: EquipmentCreateInput): Promise<EquipmentView> {
    const row = await this.prisma.equipment.create({
      data: {
        name: input.name,
        totalQuantity: input.totalQuantity,
        rate: input.rate,
        status: input.status,
        rentalPriceMethod: input.rentalPriceMethod ?? null,
      },
    });
    return toEquipmentView(row);
  }

  async update(id: string, input: EquipmentUpdateInput): Promise<EquipmentView | null> {
    const existing = await this.prisma.equipment.findUnique({ where: { id }, select: { id: true } });
    if (!existing) return null;

    const data: {
      name?: string;
      totalQuantity?: number;
      rate?: bigint;
      status?: string;
      rentalPriceMethod?: string;
    } = {};
    if (input.name !== undefined) data.name = input.name;
    if (input.totalQuantity !== undefined) data.totalQuantity = input.totalQuantity;
    if (input.rate !== undefined) data.rate = input.rate;
    if (input.status !== undefined) data.status = input.status;
    if (input.rentalPriceMethod !== undefined) data.rentalPriceMethod = input.rentalPriceMethod;

    const row = await this.prisma.equipment.update({ where: { id }, data });
    return toEquipmentView(row);
  }

  // Hard delete; 404 handled by controller when false.
  async remove(id: string): Promise<boolean> {
    const result = await this.prisma.equipment.deleteMany({ where: { id } });
    return result.count > 0;
  }
}
