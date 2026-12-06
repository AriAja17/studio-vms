// B3 (MVP H8) schedule blocks HTTP. Manager-only; OriginGuard + session + permission.
//   POST /studio-blocks (studio:block:create); GET /studio-blocks (studio:block:resolve); DELETE /studio-blocks/:id (studio:block:resolve)
//   POST /equipment-blocks (equipment:block:manage); GET /equipment-blocks; DELETE /equipment-blocks/:id (equipment:block:manage)
import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { OriginGuard } from '../auth/origin.guard';
import { SessionAuthGuard } from '../auth/session-auth.guard';
import { isUuidFormat, parseIsoDateTimeWithOffset } from '../availability/time';
import { PermissionsGuard } from '../rbac/permissions.guard';
import { RequirePermissions } from '../rbac/require-permissions.decorator';
import { validateEquipmentBlockCreate, validateStudioBlockCreate } from './blocks.dto';
import { BlockRangeFilter, BlocksService, EquipmentBlockView, StudioBlockView } from './blocks.service';

interface AuthedRequest {
  user?: { id: string };
}

function invalidRequest(message: string): BadRequestException {
  return new BadRequestException({ code: 'INVALID_REQUEST', message });
}

function notFound(message: string): NotFoundException {
  return new NotFoundException({ code: 'NOT_FOUND', message });
}

function parseOptionalIso(value: string | undefined, field: string): Date | undefined {
  if (value === undefined || value.trim() === '') return undefined;
  const parsed = parseIsoDateTimeWithOffset(value);
  if (parsed === null) throw invalidRequest(`${field} must be ISO-8601 with offset.`);
  return parsed;
}

@Controller('studio-blocks')
@UseGuards(OriginGuard, SessionAuthGuard, PermissionsGuard)
export class StudioBlocksController {
  constructor(private readonly blocks: BlocksService) {}

  @Post()
  @HttpCode(201)
  @RequirePermissions('studio:block:create')
  async create(@Body() body: unknown, @Req() request: AuthedRequest): Promise<StudioBlockView> {
    const parsed = validateStudioBlockCreate(body);
    if (!parsed.ok) throw invalidRequest('Studio block request is invalid.');
    const createdBy = request.user?.id ?? '';
    return this.blocks.createStudioBlock(parsed.value, createdBy);
  }

  // F4 (H8 follow-up): reading blocks uses studio:block:resolve, not studio:block:create.
  @Get()
  @RequirePermissions('studio:block:resolve')
  async list(
    @Query('studioId') studioId: string | undefined,
    @Query('from') from: string | undefined,
    @Query('to') to: string | undefined,
  ): Promise<StudioBlockView[]> {
    if (studioId !== undefined && !isUuidFormat(studioId)) throw invalidRequest('studioId must be a uuid.');
    const filter: BlockRangeFilter = {};
    if (studioId !== undefined) filter.studioId = studioId;
    const fromDate = parseOptionalIso(from, 'from');
    const toDate = parseOptionalIso(to, 'to');
    if (fromDate !== undefined) filter.from = fromDate;
    if (toDate !== undefined) filter.to = toDate;
    return this.blocks.listStudioBlocks(filter);
  }

  // F4 (H8 follow-up): deleting blocks uses studio:block:resolve, not studio:block:create.
  @Delete(':id')
  @HttpCode(204)
  @RequirePermissions('studio:block:resolve')
  async remove(@Param('id') id: string): Promise<void> {
    if (!isUuidFormat(id)) throw notFound('Studio block not found.');
    const removed = await this.blocks.deleteStudioBlock(id);
    if (!removed) throw notFound('Studio block not found.');
  }
}

@Controller('equipment-blocks')
@UseGuards(OriginGuard, SessionAuthGuard, PermissionsGuard)
// F4 (H8 follow-up): equipment blocks keep `equipment:block:manage` for
// POST/GET/DELETE; no `equipment:block:resolve` permission code exists.
export class EquipmentBlocksController {
  constructor(private readonly blocks: BlocksService) {}

  @Post()
  @HttpCode(201)
  @RequirePermissions('equipment:block:manage')
  async create(@Body() body: unknown, @Req() request: AuthedRequest): Promise<EquipmentBlockView> {
    const parsed = validateEquipmentBlockCreate(body);
    if (!parsed.ok) throw invalidRequest('Equipment block request is invalid.');
    const createdBy = request.user?.id ?? '';
    return this.blocks.createEquipmentBlock(parsed.value, createdBy);
  }

  @Get()
  @RequirePermissions('equipment:block:manage')
  async list(
    @Query('equipmentId') equipmentId: string | undefined,
    @Query('from') from: string | undefined,
    @Query('to') to: string | undefined,
  ): Promise<EquipmentBlockView[]> {
    if (equipmentId !== undefined && !isUuidFormat(equipmentId)) throw invalidRequest('equipmentId must be a uuid.');
    const filter: BlockRangeFilter = {};
    if (equipmentId !== undefined) filter.equipmentId = equipmentId;
    const fromDate = parseOptionalIso(from, 'from');
    const toDate = parseOptionalIso(to, 'to');
    if (fromDate !== undefined) filter.from = fromDate;
    if (toDate !== undefined) filter.to = toDate;
    return this.blocks.listEquipmentBlocks(filter);
  }

  @Delete(':id')
  @HttpCode(204)
  @RequirePermissions('equipment:block:manage')
  async remove(@Param('id') id: string): Promise<void> {
    if (!isUuidFormat(id)) throw notFound('Equipment block not found.');
    const removed = await this.blocks.deleteEquipmentBlock(id);
    if (!removed) throw notFound('Equipment block not found.');
  }
}
