import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { AlertSeverity } from '../../../../shared/domain/enums';
import { ALERT_NOTIFIER, UNIT_OF_WORK, type AlertNotifier, type UnitOfWork } from '../../../../shared/domain/ports';
import { SendCustomerOtpUseCase } from '../../../messaging/application/use-cases/send-customer-otp.use-case';
import { CUSTOMER_OTP_CRYPTO, type CustomerOtpCrypto } from '../../domain/gateways/customer-otp-crypto.gateway';
import { CUSTOMER_OTP_RATE_LIMIT, type CustomerOtpRateLimit } from '../../domain/gateways/customer-otp-rate-limit.gateway';
import { CUSTOMER_OTP_REPOSITORY, type CustomerOtpRepository } from '../../domain/repositories/customer-otp.repository';
import type { RequestCustomerOtpCommand } from '../commands/request-customer-otp.command';
import { ResolvePublicTenantUseCase } from './resolve-public-tenant.use-case';

@Injectable()
export class RequestCustomerOtpUseCase {
  constructor(
    private readonly resolveTenant: ResolvePublicTenantUseCase,
    private readonly sendOtp: SendCustomerOtpUseCase,
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(CUSTOMER_OTP_REPOSITORY) private readonly repository: CustomerOtpRepository,
    @Inject(CUSTOMER_OTP_RATE_LIMIT) private readonly rateLimit: CustomerOtpRateLimit,
    @Inject(CUSTOMER_OTP_CRYPTO) private readonly crypto: CustomerOtpCrypto,
    @Inject(ALERT_NOTIFIER) private readonly alertNotifier: AlertNotifier,
  ) {}

  async execute(slug: string, ip: string, command: RequestCustomerOtpCommand) {
    const { id: tenantId } = await this.resolveTenant.execute(slug);
    const { phoneE164 } = command.props;
    if (!await this.rateLimit.allowRequest(tenantId, phoneE164, ip)) {
      return;
    }

    const challenge = await this.unitOfWork.runInTenantTransaction(tenantId, async () => {
      await this.repository.lock(tenantId, phoneE164);
      const customerId = await this.repository.findCustomerId(tenantId, phoneE164);
      const id = randomUUID();
      const code = this.crypto.generateCode();
      const hash = this.crypto.hash(tenantId, phoneE164, id, code);
      const expiresAt = new Date(Date.now() + 5 * 60_000);
      if (!customerId) {
        return null;
      }
      await this.repository.replace(tenantId, phoneE164, id, hash, expiresAt);
      return { customerId, id, code, expiresAt };
    });

    if (challenge) {
      const { customerId, id, code, expiresAt } = challenge;
      try {
        await this.sendOtp.execute(tenantId, customerId, phoneE164, id, code, expiresAt);
      } catch {
        void this.alertNotifier.notify({
          severity: AlertSeverity.ERROR,
          title: 'Falha ao enfileirar autenticação do cliente',
          message: 'Não foi possível enfileirar o envio do código de autenticação.',
          context: RequestCustomerOtpUseCase.name,
          fingerprint: `customer-otp-enqueue:${tenantId}`,
          tenantId,
        }).catch(() => undefined);
      }
    }
  }
}
