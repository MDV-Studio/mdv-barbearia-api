import { Global, Module } from '@nestjs/common';
import { AUDIT_LOGGER, UNIT_OF_WORK } from '../../domain/ports';
import { PrismaAuditLogger } from './prisma-audit-logger';
import { PrismaService } from './prisma.service';
import { PrismaUnitOfWork } from './prisma-unit-of-work';

@Global()
@Module({
  providers: [
    PrismaService,
    {
      provide: UNIT_OF_WORK,
      useClass: PrismaUnitOfWork,
    },
    {
      provide: AUDIT_LOGGER,
      useClass: PrismaAuditLogger,
    },
  ],
  exports: [PrismaService, UNIT_OF_WORK, AUDIT_LOGGER],
})
export class PrismaModule {}
