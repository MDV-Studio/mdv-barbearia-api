import { Module } from '@nestjs/common';
import {
  CreateServiceUseCase,
  DeactivateServiceUseCase,
  ListServicesUseCase,
  UpdateServiceUseCase,
} from './application/use-cases';
import { SERVICE_REPOSITORY } from './domain/repositories';
import { ServicePrismaRepository } from './infra/persistence/prisma/service.prisma.repository';
import { ServicesController } from './presentation/http/controllers/services.controller';

@Module({
  controllers: [ServicesController],
  providers: [
    {
      provide: SERVICE_REPOSITORY,
      useClass: ServicePrismaRepository,
    },
    ListServicesUseCase,
    CreateServiceUseCase,
    UpdateServiceUseCase,
    DeactivateServiceUseCase,
  ],
  exports: [ListServicesUseCase],
})
export class CatalogModule {}
