import { Inject, Injectable } from '@nestjs/common';
import { UNIT_OF_WORK, type UnitOfWork } from '../../../../shared/domain/ports';
import { WhatsappAccountStatus } from '../../domain/enums';
import {
  MESSAGE_LOG_REPOSITORY,
  WHATSAPP_ACCOUNT_REPOSITORY,
  type MessageLogRepository,
  type WhatsappAccountRepository,
} from '../../domain/repositories';

export interface WhatsappStatusOutput {
  configured: boolean;
  status: WhatsappAccountStatus;
  wabaId: string | null;
  phoneNumberId: string | null;
  displayPhoneNumber: string | null;
  botEnabled: boolean;
  approvedTemplatesCount: number;
  recentFailuresLast24h: number;
  lastHealthCheckAt: string | null;
}

@Injectable()
export class GetWhatsappStatusUseCase {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
    @Inject(WHATSAPP_ACCOUNT_REPOSITORY)
    private readonly accountRepository: WhatsappAccountRepository,
    @Inject(MESSAGE_LOG_REPOSITORY)
    private readonly messageLogRepository: MessageLogRepository,
  ) {}

  execute(tenantId: string): Promise<WhatsappStatusOutput> {
    const last24h = new Date(Date.now() - 24 * 60 * 60 * 1000);

    return this.unitOfWork.runInTenantTransaction(tenantId, async () => {
      const [account, approvedTemplatesCount, recentFailuresLast24h] =
        await Promise.all([
          this.accountRepository.findByTenantId(tenantId),
          this.messageLogRepository.countApprovedTemplates(tenantId),
          this.messageLogRepository.countRecentFailures(tenantId, last24h),
        ]);

      if (!account) {
        return {
          configured: false,
          status: WhatsappAccountStatus.DISCONNECTED,
          wabaId: null,
          phoneNumberId: null,
          displayPhoneNumber: null,
          botEnabled: false,
          approvedTemplatesCount: 0,
          recentFailuresLast24h: 0,
          lastHealthCheckAt: null,
        };
      }

      return {
        configured: true,
        status: account.status,
        wabaId: account.wabaId,
        phoneNumberId: account.phoneNumberId,
        displayPhoneNumber: account.displayPhoneNumber,
        botEnabled: account.botEnabled,
        approvedTemplatesCount,
        recentFailuresLast24h,
        lastHealthCheckAt: account.lastHealthCheckAt
          ? account.lastHealthCheckAt.toISOString()
          : null,
      };
    });
  }
}
