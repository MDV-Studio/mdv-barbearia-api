import { Inject, Injectable } from '@nestjs/common';
import { ResourceNotFoundError } from '../../../../shared/domain/errors';
import {
  AUDIT_LOGGER,
  UNIT_OF_WORK,
  type AuditLogger,
  type UnitOfWork,
} from '../../../../shared/domain/ports';
import type { BotSession } from '../../domain/entities';
import {
  BOT_SESSION_CACHE,
  type BotSessionCacheGateway,
} from '../../domain/gateways';
import {
  BOT_SESSION_REPOSITORY,
  type BotSessionRepository,
} from '../../domain/repositories';

@Injectable()
export class ResolveBotHandoffUseCase {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
    @Inject(BOT_SESSION_REPOSITORY)
    private readonly sessionRepository: BotSessionRepository,
    @Inject(BOT_SESSION_CACHE)
    private readonly sessionCache: BotSessionCacheGateway,
    @Inject(AUDIT_LOGGER)
    private readonly auditLogger: AuditLogger,
  ) {}

  async execute(
    tenantId: string,
    sessionId: string,
    actorUserId: string,
  ): Promise<BotSession> {
    const resolved = await this.unitOfWork.runInTenantTransaction(
      tenantId,
      async () => {
        const existing = await this.sessionRepository.findById(
          tenantId,
          sessionId,
        );
        if (!existing) {
          throw new ResourceNotFoundError('Sessão de atendimento não encontrada.');
        }

        const updated = await this.sessionRepository.resolveHandoff(
          tenantId,
          sessionId,
          actorUserId,
        );

        await this.auditLogger.record({
          tenantId,
          userId: actorUserId,
          action: 'BOT_HANDOFF_RESOLVED',
          entity: 'bot_sessions',
          entityId: updated.id,
          after: {
            phoneE164: updated.phoneE164,
            handoffStatus: updated.handoffStatus,
          },
        });

        return updated;
      },
    );

    await this.sessionCache.delete(tenantId, resolved.phoneE164);
    return resolved;
  }
}
