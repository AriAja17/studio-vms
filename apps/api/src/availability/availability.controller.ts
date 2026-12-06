// A6 (MVP H3) availability HTTP. Public read-only.
// Malformed studio id -> 404 NOT_FOUND (never a Prisma error);
// invalid query -> 400 INVALID_REQUEST; missing/inactive studio/equipment -> 404.
import { BadRequestException, Controller, Get, NotFoundException, Param, Query } from '@nestjs/common';
import { validateAvailabilityQuery } from './availability.dto';
import { AvailabilityResult, AvailabilityService } from './availability.service';
import { isUuidFormat } from './time';

@Controller()
export class AvailabilityController {
  constructor(private readonly availability: AvailabilityService) {}

  @Get('studios/:id/availability')
  async check(@Param('id') id: string, @Query() query: Record<string, unknown>): Promise<AvailabilityResult> {
    if (!isUuidFormat(id)) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Studio not found.' });

    const parsed = validateAvailabilityQuery(query);
    if (!parsed.ok) throw new BadRequestException({ code: 'INVALID_REQUEST', message: 'Availability request is invalid.' });

    return this.availability.checkStudioAvailability({
      studioId: id,
      startsAt: parsed.value.startsAt,
      durationHours: parsed.value.durationHours,
      equipment: parsed.value.equipment,
    });
  }
}
