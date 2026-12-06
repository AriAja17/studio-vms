import { Inject, Module, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { AccountService } from './account.service';
import { AuthController } from './auth.controller';
import { OriginGuard } from './origin.guard';
import { PasswordService } from './password.service';
import { SessionService } from './session.service';
import { SessionAuthGuard } from './session-auth.guard';
import { SmtpTokenDelivery, loadSmtpConfigFromEnv } from './smtp-token-delivery';
import { PRISMA_CLIENT } from '../common/prisma-client.token';
import { EquipmentController } from '../catalog/equipment.controller';
import { EquipmentService } from '../catalog/equipment.service';
import { PermissionsGuard } from '../rbac/permissions.guard';
import { RbacController } from '../rbac/rbac.controller';
import { RbacService } from '../rbac/rbac.service';
import { StudioController } from '../catalog/studio.controller';
import { StudioService } from '../catalog/studio.service';
import { AvailabilityController } from '../availability/availability.controller';
import { AvailabilityService, CLOCK, Clock } from '../availability/availability.service';
import { PricingController } from '../pricing/pricing.controller';
import { PricingService } from '../pricing/pricing.service';
import { OpenApiController } from '../openapi/openapi.controller';
import { OrdersController } from '../orders/orders.controller';
import { AssistedOrdersController } from '../orders/assisted-orders.controller';
import { OrdersService } from '../orders/orders.service';
import { OrderExpiryJob } from '../orders/order-expiry.job';
import { PaymentsController } from '../payments/payments.controller';
import { PaymentsService } from '../payments/payments.service';
import { PAYMENT_GATEWAY } from '../payments/payment-gateway';
import { SimulatedPaymentGateway } from '../payments/simulated-payment-gateway';
import { BookingsController } from '../bookings/bookings.controller';
import { BookingsService } from '../bookings/bookings.service';
import { EquipmentBlocksController, StudioBlocksController } from '../blocks/blocks.controller';
import { BlocksService } from '../blocks/blocks.service';

export { PRISMA_CLIENT };

@Module({
  controllers: [
    AuthController,
    RbacController,
    StudioController,
    EquipmentController,
    AvailabilityController,
    PricingController,
    OpenApiController,
    OrdersController,
    AssistedOrdersController,
    PaymentsController,
    BookingsController,
    StudioBlocksController,
    EquipmentBlocksController,
  ],
  providers: [
    {
      provide: PRISMA_CLIENT,
      useFactory: (): PrismaClient => new PrismaClient(),
    },
    {
      provide: AccountService,
      useFactory: (prisma: PrismaClient): AccountService =>
        new AccountService(
          prisma,
          new PasswordService(),
          new SmtpTokenDelivery(loadSmtpConfigFromEnv()),
        ),
      inject: [PRISMA_CLIENT],
    },
    {
      provide: SessionService,
      useFactory: (prisma: PrismaClient): SessionService => new SessionService(prisma),
      inject: [PRISMA_CLIENT],
    },
    {
      provide: RbacService,
      useFactory: (prisma: PrismaClient): RbacService => new RbacService(prisma),
      inject: [PRISMA_CLIENT],
    },
    OriginGuard,
    SessionAuthGuard,
    PermissionsGuard,
    {
      provide: StudioService,
      useFactory: (prisma: PrismaClient): StudioService => new StudioService(prisma),
      inject: [PRISMA_CLIENT],
    },
    {
      provide: EquipmentService,
      useFactory: (prisma: PrismaClient): EquipmentService => new EquipmentService(prisma),
      inject: [PRISMA_CLIENT],
    },
    {
      provide: CLOCK,
      useFactory: (): Clock => () => new Date(),
    },
    {
      provide: AvailabilityService,
      useFactory: (prisma: PrismaClient, clock: Clock): AvailabilityService => new AvailabilityService(prisma, clock),
      inject: [PRISMA_CLIENT, CLOCK],
    },
    {
      provide: PricingService,
      useFactory: (prisma: PrismaClient, availability: AvailabilityService): PricingService =>
        new PricingService(prisma, availability),
      inject: [PRISMA_CLIENT, AvailabilityService],
    },
    {
      provide: OrdersService,
      useFactory: (prisma: PrismaClient, availability: AvailabilityService, pricing: PricingService, clock: Clock): OrdersService =>
        new OrdersService(prisma, availability, pricing, clock),
      inject: [PRISMA_CLIENT, AvailabilityService, PricingService, CLOCK],
    },
    {
      provide: PAYMENT_GATEWAY,
      useValue: new SimulatedPaymentGateway(),
    },
    {
      provide: PaymentsService,
      useFactory: (prisma: PrismaClient, orders: OrdersService, clock: Clock, gateway: SimulatedPaymentGateway): PaymentsService =>
        new PaymentsService(prisma, gateway, clock, orders),
      inject: [PRISMA_CLIENT, OrdersService, CLOCK, PAYMENT_GATEWAY],
    },
    OrderExpiryJob,
    {
      provide: BookingsService,
      useFactory: (prisma: PrismaClient, clock: Clock): BookingsService => new BookingsService(prisma, clock),
      inject: [PRISMA_CLIENT, CLOCK],
    },
    {
      provide: BlocksService,
      useFactory: (prisma: PrismaClient): BlocksService => new BlocksService(prisma),
      inject: [PRISMA_CLIENT],
    },
  ],
})
export class AuthModule implements OnModuleDestroy {
  constructor(@Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient) {}

  async onModuleDestroy(): Promise<void> {
    await this.prisma.$disconnect();
  }
}
