// A5 (MVP H2) studio catalog service. PrismaClient injected.
// Studio create/update writes operating hours in one transaction; on update the
// full operating-hours set is replaced. hourlyRate (BigInt) is serialized to a
// string in views; operating hours are local wall-clock "HH:mm".
import { Injectable } from '@nestjs/common';
import { Prisma, PrismaClient, Studio, StudioOperatingHour } from '@prisma/client';
import { StudioCreateInput, StudioOperatingHourInput, StudioUpdateInput } from './studio.dto';

export interface StudioOperatingHourView {
  dayOfWeek: number;
  opensAt: string; // "HH:mm"
  closesAt: string; // "HH:mm"
}

export interface StudioView {
  id: string;
  name: string;
  description: string | null;
  hourlyRate: string | null;
  status: string;
  facilities: string | null;
  startGranularityMinutes: number;
  operatingHours: StudioOperatingHourView[];
}

const STUDIO_INCLUDE = {
  operatingHours: { orderBy: { dayOfWeek: 'asc' as const } },
} satisfies Prisma.StudioInclude;

type StudioWithHours = Studio & { operatingHours: StudioOperatingHour[] };

function formatTime(date: Date): string {
  const hh = String(date.getUTCHours()).padStart(2, '0');
  const mm = String(date.getUTCMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function toHourView(hour: StudioOperatingHour): StudioOperatingHourView {
  return { dayOfWeek: hour.dayOfWeek, opensAt: formatTime(hour.opensAt), closesAt: formatTime(hour.closesAt) };
}

function toStudioView(studio: StudioWithHours): StudioView {
  return {
    id: studio.id,
    name: studio.name,
    description: studio.description,
    hourlyRate: studio.hourlyRate === null ? null : studio.hourlyRate.toString(),
    status: studio.status,
    facilities: studio.facilities,
    startGranularityMinutes: studio.startGranularityMinutes,
    operatingHours: studio.operatingHours.map(toHourView),
  };
}

function parseHhmm(hhmm: string): { hours: number; minutes: number } {
  const [h, m] = hhmm.split(':');
  return { hours: Number(h), minutes: Number(m) };
}

// Postgres `time` without tz: store local wall-clock on a fixed epoch date.
function timeDate(hhmm: string): Date {
  const { hours, minutes } = parseHhmm(hhmm);
  return new Date(Date.UTC(1970, 0, 1, hours, minutes, 0, 0));
}

function toHourCreate(studioId: string, hours: StudioOperatingHourInput[]) {
  return hours.map((hour) => ({
    studioId,
    dayOfWeek: hour.dayOfWeek,
    opensAt: timeDate(hour.opensAt),
    closesAt: timeDate(hour.closesAt),
  }));
}

@Injectable()
export class StudioService {
  constructor(private readonly prisma: PrismaClient) {}

  async listActive(): Promise<StudioView[]> {
    const studios = await this.prisma.studio.findMany({
      where: { status: 'ACTIVE' },
      include: STUDIO_INCLUDE,
    });
    return studios.map(toStudioView);
  }

  async listAll(): Promise<StudioView[]> {
    const studios = await this.prisma.studio.findMany({ include: STUDIO_INCLUDE });
    return studios.map(toStudioView);
  }

  async get(id: string): Promise<StudioView | null> {
    const studio = await this.prisma.studio.findUnique({ where: { id }, include: STUDIO_INCLUDE });
    return studio ? toStudioView(studio) : null;
  }

  async create(input: StudioCreateInput): Promise<StudioView> {
    const studio = await this.prisma.$transaction(async (tx) => {
      const created = await tx.studio.create({
        data: {
          name: input.name,
          hourlyRate: input.hourlyRate,
          status: input.status,
          facilities: input.facilities ?? null,
          startGranularityMinutes: input.startGranularityMinutes,
        },
      });
      if (input.operatingHours && input.operatingHours.length > 0) {
        await tx.studioOperatingHour.createMany({ data: toHourCreate(created.id, input.operatingHours) });
      }
      return tx.studio.findUniqueOrThrow({ where: { id: created.id }, include: STUDIO_INCLUDE });
    });
    return toStudioView(studio);
  }

  async update(id: string, input: StudioUpdateInput): Promise<StudioView | null> {
    const studio = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.studio.findUnique({ where: { id }, select: { id: true } });
      if (!existing) return null;

      const data: Prisma.StudioUpdateInput = {};
      if (input.name !== undefined) data.name = input.name;
      if (input.hourlyRate !== undefined) data.hourlyRate = input.hourlyRate;
      if (input.status !== undefined) data.status = input.status;
      if (input.facilities !== undefined) data.facilities = input.facilities;
      if (input.startGranularityMinutes !== undefined) {
        data.startGranularityMinutes = input.startGranularityMinutes;
      }

      if (Object.keys(data).length > 0) {
        await tx.studio.update({ where: { id }, data });
      }

      if (input.operatingHours !== undefined) {
        // Replace all rows on update, atomically with the studio update.
        await tx.studioOperatingHour.deleteMany({ where: { studioId: id } });
        if (input.operatingHours.length > 0) {
          await tx.studioOperatingHour.createMany({ data: toHourCreate(id, input.operatingHours) });
        }
      }

      return tx.studio.findUniqueOrThrow({ where: { id }, include: STUDIO_INCLUDE });
    });
    return studio ? toStudioView(studio) : null;
  }

  // Deactivate instead of hard delete; child_bookings FK forbids hard delete.
  // Idempotent: repeated calls keep status INACTIVE.
  async deactivate(id: string): Promise<void> {
    await this.prisma.studio.updateMany({ where: { id }, data: { status: 'INACTIVE' } });
  }
}
