import { Module } from '@nestjs/common';
import {
  CloseCashSessionUseCase,
  GetCurrentCashSessionUseCase,
  OpenCashSessionUseCase,
  RecordCashMovementUseCase,
} from './application/use-cases';
import { CASH_SESSION_REPOSITORY } from './domain/repositories';
import { CashSessionPrismaRepository } from './infra/persistence/prisma/cash-session.prisma.repository';
import { CashSessionsController } from './presentation/http/controllers/cash-sessions.controller';

@Module({
  controllers: [CashSessionsController],
  providers: [
    {
      provide: CASH_SESSION_REPOSITORY,
      useClass: CashSessionPrismaRepository,
    },
    GetCurrentCashSessionUseCase,
    OpenCashSessionUseCase,
    RecordCashMovementUseCase,
    CloseCashSessionUseCase,
  ],
  exports: [CASH_SESSION_REPOSITORY],
})
export class CashRegisterModule {}
