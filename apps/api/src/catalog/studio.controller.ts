// A5 (MVP H2) studio catalog HTTP. Public reads; mutations require session +
// permissions. CSRF Origin check at controller level. Error envelope
// `{ error: { code, message, traceId, details? } }`; validation failure -> 400 INVALID_REQUEST.
import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  Inject,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { OriginGuard } from '../auth/origin.guard';
import { SessionService } from '../auth/session.service';
import { SessionAuthGuard } from '../auth/session-auth.guard';
import { PRISMA_CLIENT } from '../common/prisma-client.token';
import { PermissionsGuard } from '../rbac/permissions.guard';
import { RequirePermissions } from '../rbac/require-permissions.decorator';
import { RbacService } from '../rbac/rbac.service';
import { validateStudioCreate, validateStudioUpdate } from './studio.dto';
import { requireSessionPermission } from './status-all-access';
import { StudioService, StudioView } from './studio.service';

interface RequestLike {
  headers: { cookie?: string };
}

function invalidRequest(message: string): BadRequestException {
  return new BadRequestException({ code: 'INVALID_REQUEST', message });
}

function notFound(message: string): NotFoundException {
  return new NotFoundException({ code: 'NOT_FOUND', message });
}

@Controller('studios')
@UseGuards(OriginGuard)
export class StudioController {
  constructor(
    private readonly studios: StudioService,
    private readonly sessionService: SessionService,
    private readonly rbacService: RbacService,
    @Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient,
  ) {}

  // Public; default active-only. `?status=all` requires session + studio:read.
  @Get()
  async list(@Query('status') status: string | undefined, @Req() request: RequestLike): Promise<StudioView[]> {
    if (status === 'all') {
      await this.requireStatusAllAccess(request, 'studio:read');
      return this.studios.listAll();
    }
    return this.studios.listActive();
  }

  // Public; 404 NOT_FOUND if missing. Non-ACTIVE records 404 unless
  // `?status=all` + valid session + studio:read; otherwise 404 (never 401).
  @Get(':id')
  async get(
    @Param('id') id: string,
    @Query('status') status: string | undefined,
    @Req() request: RequestLike,
  ): Promise<StudioView> {
    const studio = await this.studios.get(id);
    if (!studio) throw notFound('Studio not found.');
    if (studio.status !== 'ACTIVE') {
      if (status !== 'all') throw notFound('Studio not found.');
      // F1 (H8 follow-up): non-ACTIVE + status=all is returned only to a caller
      // with a valid session AND studio:read; unauthenticated (401) / forbidden
      // (403) from `requireStatusAllAccess` becomes 404 NOT_FOUND (never 401
      // for this case); any other (DB/runtime) error is rethrown -> 500.
      // `requireStatusAllAccess` still enforces session + permission on the
      // authorized path (unchanged behavior for `?status=all` lists).
      try {
        await this.requireStatusAllAccess(request, 'studio:read');
      } catch (err) {
        if (err instanceof UnauthorizedException || err instanceof ForbiddenException) {
          throw notFound('Studio not found.');
        }
        throw err;
      }
    }
    return studio;
  }

  @Post()
  @UseGuards(SessionAuthGuard, PermissionsGuard)
  @RequirePermissions('studio:create')
  async create(@Body() body: unknown): Promise<StudioView> {
    const parsed = validateStudioCreate(body);
    if (!parsed.ok) throw invalidRequest('Studio request is invalid.');
    return this.studios.create(parsed.value);
  }

  @Patch(':id')
  @UseGuards(SessionAuthGuard, PermissionsGuard)
  @RequirePermissions('studio:update')
  async update(@Param('id') id: string, @Body() body: unknown): Promise<StudioView> {
    const parsed = validateStudioUpdate(body);
    if (!parsed.ok) throw invalidRequest('Studio request is invalid.');
    const studio = await this.studios.update(id, parsed.value);
    if (!studio) throw notFound('Studio not found.');
    return studio;
  }

  // Sets status INACTIVE; idempotent; child_bookings FK forbids hard delete.
  @Delete(':id')
  @HttpCode(204)
  @UseGuards(SessionAuthGuard, PermissionsGuard)
  @RequirePermissions('studio:update')
  async deactivate(@Param('id') id: string): Promise<void> {
    await this.studios.deactivate(id);
  }

  // Manual session + permission check for `?status=all` on public reads (a
  // public GET cannot also carry unconditional guards). Single shared helper.
  private async requireStatusAllAccess(request: RequestLike, code: string): Promise<void> {
    await requireSessionPermission(request, code, {
      sessionService: this.sessionService,
      rbacService: this.rbacService,
      prisma: this.prisma,
    });
  }
}
