import { Module } from '@nestjs/common';
import {
  CreateProfessionalUseCase,
  CreateTimeOffUseCase,
  DeleteTimeOffUseCase,
  ListProfessionalsUseCase,
  ListTimeOffsUseCase,
  SetProfessionalServicesUseCase,
  SetWorkingHoursUseCase,
  UpdateProfessionalUseCase,
} from './application/use-cases';
import { AVAILABILITY_CACHE_INVALIDATOR } from './domain/gateways';
import { STAFF_REPOSITORY } from './domain/repositories';
import { RedisAvailabilityCacheInvalidatorGateway } from './infra/cache/redis-availability-cache-invalidator.gateway';
import { StaffPrismaRepository } from './infra/persistence/prisma/staff.prisma.repository';
import { ProfessionalsController } from './presentation/http/controllers/professionals.controller';

@Module({
  controllers: [ProfessionalsController],
  providers: [
    {
      provide: STAFF_REPOSITORY,
      useClass: StaffPrismaRepository,
    },
    {
      provide: AVAILABILITY_CACHE_INVALIDATOR,
      useClass: RedisAvailabilityCacheInvalidatorGateway,
    },
    ListProfessionalsUseCase,
    CreateProfessionalUseCase,
    UpdateProfessionalUseCase,
    SetProfessionalServicesUseCase,
    SetWorkingHoursUseCase,
    ListTimeOffsUseCase,
    CreateTimeOffUseCase,
    DeleteTimeOffUseCase,
  ],
  exports: [ListProfessionalsUseCase],
})
export class StaffModule {}
