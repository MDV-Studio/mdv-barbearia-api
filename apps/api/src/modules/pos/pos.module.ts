import { Module } from '@nestjs/common';
import {
  CreateExternalBankAccountUseCase,
  CreatePosTerminalUseCase,
  DeactivateExternalBankAccountUseCase,
  DeactivatePosTerminalUseCase,
  GenerateExternalAccountPixPayloadUseCase,
  ListExternalBankAccountsUseCase,
  ListPosTerminalsUseCase,
  SetPosFeeRulesUseCase,
  UpdateExternalBankAccountUseCase,
  UpdatePosTerminalUseCase,
} from './application/use-cases';
import {
  EXTERNAL_BANK_ACCOUNT_REPOSITORY,
  POS_TERMINAL_REPOSITORY,
} from './domain/repositories';
import {
  ExternalBankAccountPrismaRepository,
  PosTerminalPrismaRepository,
} from './infra/persistence/prisma/pos.prisma.repositories';
import { ExternalBankAccountsController } from './presentation/http/controllers/external-bank-accounts.controller';
import { PosTerminalsController } from './presentation/http/controllers/pos-terminals.controller';

@Module({
  controllers: [PosTerminalsController, ExternalBankAccountsController],
  providers: [
    {
      provide: POS_TERMINAL_REPOSITORY,
      useClass: PosTerminalPrismaRepository,
    },
    {
      provide: EXTERNAL_BANK_ACCOUNT_REPOSITORY,
      useClass: ExternalBankAccountPrismaRepository,
    },
    ListPosTerminalsUseCase,
    CreatePosTerminalUseCase,
    UpdatePosTerminalUseCase,
    DeactivatePosTerminalUseCase,
    SetPosFeeRulesUseCase,
    ListExternalBankAccountsUseCase,
    CreateExternalBankAccountUseCase,
    UpdateExternalBankAccountUseCase,
    DeactivateExternalBankAccountUseCase,
    GenerateExternalAccountPixPayloadUseCase,
  ],
  exports: [POS_TERMINAL_REPOSITORY, EXTERNAL_BANK_ACCOUNT_REPOSITORY],
})
export class PosModule {}
