import { Module } from '@nestjs/common';
import {
  GetTenantOverviewUseCase,
  UpdateTenantProfileUseCase,
  UpdateTenantSettingsUseCase,
} from './application/use-cases';
import { TENANT_REPOSITORY } from './domain/repositories';
import { TenantPrismaRepository } from './infra/persistence/prisma/tenant.prisma.repository';
import { TenantsController } from './presentation/http/controllers/tenants.controller';

@Module({
  controllers: [TenantsController],
  providers: [
    {
      provide: TENANT_REPOSITORY,
      useClass: TenantPrismaRepository,
    },
    GetTenantOverviewUseCase,
    UpdateTenantProfileUseCase,
    UpdateTenantSettingsUseCase,
  ],
  exports: [GetTenantOverviewUseCase],
})
export class TenantsModule {}
