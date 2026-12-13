import { Inject, Injectable } from '@nestjs/common';
import { UNIT_OF_WORK, type UnitOfWork } from '../../../../shared/domain/ports';
import type { BotSession } from '../../domain/entities';
import {
  BOT_SESSION_REPOSITORY,
  type BotSessionRepository,
} from '../../domain/repositories';

@Injectable()
export class ListBotHandoffsUseCase {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
    @Inject(BOT_SESSION_REPOSITORY)
    private readonly sessionRepository: BotSessionRepository,
  ) {}

  execute(tenantId: string): Promise<BotSession[]> {
    return this.unitOfWork.runInTenantTransaction(tenantId, () =>
      this.sessionRepository.listPendingHandoffs(tenantId),
    );
  }
}
