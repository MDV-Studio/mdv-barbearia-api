import { Inject, Injectable } from '@nestjs/common';
import {
  AUDIT_LOGGER,
  SECRETS_CIPHER,
  UNIT_OF_WORK,
  type AuditLogger,
  type SecretsCipher,
  type UnitOfWork,
} from '../../../../shared/domain/ports';
import type { WhatsappAccount } from '../../domain/entities';
import { WhatsappAccountStatus } from '../../domain/enums';
import {
  MESSAGING_PROVIDER,
  type MessagingProvider,
} from '../../domain/gateways';
import {
  WHATSAPP_ACCOUNT_REPOSITORY,
  type WhatsappAccountRepository,
} from '../../domain/repositories';
import type { ConfigureWhatsappAccountCommand } from '../commands';

@Injectable()
export class ConfigureWhatsappAccountUseCase {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
    @Inject(WHATSAPP_ACCOUNT_REPOSITORY)
    private readonly accountRepository: WhatsappAccountRepository,
    @Inject(MESSAGING_PROVIDER)
    private readonly messagingProvider: MessagingProvider,
    @Inject(SECRETS_CIPHER)
    private readonly secretsCipher: SecretsCipher,
    @Inject(AUDIT_LOGGER)
    private readonly auditLogger: AuditLogger,
  ) {}

  async execute(
    tenantId: string,
    actorUserId: string,
    command: ConfigureWhatsappAccountCommand,
  ): Promise<WhatsappAccount> {
    const {
      wabaId,
      phoneNumberId,
      displayPhoneNumber,
      accessToken,
      botEnabled,
      skipHealthCheck,
    } = command.props;

    const health = skipHealthCheck
      ? {
          healthy: true,
          displayPhoneNumber: displayPhoneNumber ?? null,
          verifiedName: null,
          qualityRating: null,
        }
      : await this.messagingProvider.checkAccountHealth({
          phoneNumberId,
          accessToken,
        });

    const encryptedAccessToken = this.secretsCipher.encrypt(accessToken);
    const status = health.healthy
      ? WhatsappAccountStatus.CONNECTED
      : WhatsappAccountStatus.ERROR;

    return this.unitOfWork.runInTenantTransaction(tenantId, async () => {
      const saved = await this.accountRepository.upsert({
        tenantId,
        wabaId,
        phoneNumberId,
        displayPhoneNumber:
          health.displayPhoneNumber ?? displayPhoneNumber ?? null,
        encryptedAccessToken,
        status,
        botEnabled,
        lastHealthCheckAt: new Date(),
      });

      await this.auditLogger.record({
        tenantId,
        userId: actorUserId,
        action: 'WHATSAPP_ACCOUNT_CONFIGURED',
        entity: 'whatsapp_accounts',
        entityId: saved.id,
        after: {
          wabaId: saved.wabaId,
          phoneNumberId: saved.phoneNumberId,
          displayPhoneNumber: saved.displayPhoneNumber,
          status: saved.status,
          botEnabled: saved.botEnabled,
        },
      });

      return saved;
    });
  }
}
