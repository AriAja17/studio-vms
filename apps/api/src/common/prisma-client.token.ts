// DI token for the shared PrismaClient instance. Kept in a standalone module so
// guards can inject it without importing auth.module (which would create a
// circular dependency during decorator evaluation).
export const PRISMA_CLIENT = 'PRISMA_CLIENT';
