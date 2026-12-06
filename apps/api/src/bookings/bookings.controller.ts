// A9 (MVP H6): booking endpoints.
// GET /me/bookings (session); GET /bookings (session + booking:read-operational);
// GET /bookings/:id (session; owner or booking:read-operational via RbacService);
// POST /bookings/:id/cancel (session + Origin; owner or booking:cancel:manage);
// PATCH /bookings/:id/status (session + Origin + booking:read-operational).
// MVP simplification: status PATCH reuses `booking:read-operational`;
// production uses checkin/checkout-specific permissions.
// Optional filters ?status=&date=&from=&to=; invalid -> 400 INVALID_REQUEST.
import { BadRequestException, Body, Controller, Get, Param, Patch, Post, Query, Req, UnauthorizedException, UseGuards } from '@nestjs/common';
import { OriginGuard } from '../auth/origin.guard';
import { SessionAuthGuard } from '../auth/session-auth.guard';
import { PermissionsGuard } from '../rbac/permissions.guard';
import { RequirePermissions } from '../rbac/require-permissions.decorator';
import { RbacService } from '../rbac/rbac.service';
import { validateListFilter, validateStatusUpdate } from './bookings.dto';
import { BookingsService, PERMISSION_BOOKING_CANCEL_MANAGE, PERMISSION_BOOKING_READ_OPERATIONAL } from './bookings.service';

interface AuthedRequest {
  user?: { id: string };
}

@Controller()
@UseGuards(OriginGuard)
export class BookingsController {
  constructor(
    private readonly bookings: BookingsService,
    private readonly rbac: RbacService,
  ) {}

  @Get('me/bookings')
  @UseGuards(SessionAuthGuard)
  async listMine(@Req() request: AuthedRequest, @Query() query: unknown): Promise<unknown> {
    const userId = requireUserId(request);
    const parsed = validateListFilter(query);
    if (!parsed.ok) throw invalidRequest();
    return this.bookings.listMine(userId, parsed.value);
  }

  @Get('bookings')
  @UseGuards(SessionAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSION_BOOKING_READ_OPERATIONAL)
  async listOperational(@Query() query: unknown): Promise<unknown> {
    const parsed = validateListFilter(query);
    if (!parsed.ok) throw invalidRequest();
    return this.bookings.listOperational(parsed.value);
  }

  @Get('bookings/:id')
  @UseGuards(SessionAuthGuard)
  async readOne(@Param('id') bookingId: string, @Req() request: AuthedRequest): Promise<unknown> {
    const userId = requireUserId(request);
    const canReadOperational = await this.rbac.hasPermission(userId, PERMISSION_BOOKING_READ_OPERATIONAL);
    return this.bookings.getForViewer(bookingId, { id: userId, canReadOperational });
  }

  @Post('bookings/:id/cancel')
  @UseGuards(SessionAuthGuard)
  async cancel(@Param('id') bookingId: string, @Req() request: AuthedRequest): Promise<unknown> {
    const userId = requireUserId(request);
    const canCancelManage = await this.rbac.hasPermission(userId, PERMISSION_BOOKING_CANCEL_MANAGE);
    return this.bookings.cancel(bookingId, { id: userId, canCancelManage });
  }

  // MVP simplification: `booking:read-operational` gates status PATCH;
  // production uses checkin/checkout-specific permissions.
  @Patch('bookings/:id/status')
  @UseGuards(SessionAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSION_BOOKING_READ_OPERATIONAL)
  async updateStatus(@Param('id') bookingId: string, @Body() body: unknown): Promise<unknown> {
    const parsed = validateStatusUpdate(body);
    if (!parsed.ok) throw invalidRequest();
    return this.bookings.updateStatus(bookingId, parsed.value.status);
  }
}

function requireUserId(request: AuthedRequest): string {
  const userId = request.user?.id;
  if (!userId) throw new UnauthorizedException({ code: 'UNAUTHENTICATED', message: 'Authentication required.' });
  return userId;
}

function invalidRequest(): BadRequestException {
  return new BadRequestException({ code: 'INVALID_REQUEST', message: 'The request is invalid.' });
}
