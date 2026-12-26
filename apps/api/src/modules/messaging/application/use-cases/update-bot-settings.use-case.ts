import { Inject, Injectable } from '@nestjs/common';
import { ResourceNotFoundError } from '../../../../shared/domain/errors';
import {
  AUDIT_LOGGER,
  UNIT_OF_WORK,
  type AuditLogger,
  type UnitOfWork,
} from '../../../../shared/domain/ports';
import type { WhatsappAccount } from '../../domain/entities';
import {
  WHATSAPP_ACCOUNT_REPOSITORY,
  type WhatsappAccountRepository,
} from '../../domain/repositories';
import type { UpdateBotSettingsCommand } from '../commands';

@Injectable()
export class UpdateBotSettingsUseCase {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
    @Inject(WHATSAPP_ACCOUNT_REPOSITORY)
    private readonly accountRepository: WhatsappAccountRepository,
    @Inject(AUDIT_LOGGER)
    private readonly auditLogger: AuditLogger,
  ) {}

  execute(
    tenantId: string,
    actorUserId: string,
    command: UpdateBotSettingsCommand,
  ): Promise<WhatsappAccount> {
    return this.unitOfWork.runInTenantTransaction(tenantId, async () => {
      const current = await this.accountRepository.findByTenantId(tenantId);
      if (!current) {
        throw new ResourceNotFoundError(
          'Conta do WhatsApp ainda não configurada para esta barbearia.',
        );
      }

      const updated = await this.accountRepository.updateBotEnabled(
        tenantId,
        command.props.botEnabled,
      );

      await this.auditLogger.record({
        tenantId,
        userId: actorUserId,
        action: 'whatsapp.bot_settings.updated',
        entity: 'whatsapp_accounts',
        entityId: updated.id,
        before: { botEnabled: current.botEnabled },
        after: { botEnabled: updated.botEnabled },
      });

      return updated;
    });
  }
}
