import { Inject, Injectable } from '@nestjs/common';
import { UnauthorizedError } from '../../../../shared/domain/errors';
import { UNIT_OF_WORK, type UnitOfWork } from '../../../../shared/domain/ports';
import { CUSTOMER_OTP_CRYPTO, type CustomerOtpCrypto } from '../../domain/gateways/customer-otp-crypto.gateway';
import { CUSTOMER_OTP_REPOSITORY, type CustomerOtpRepository } from '../../domain/repositories/customer-otp.repository';
import type { VerifyCustomerOtpCommand } from '../commands/verify-customer-otp.command';
import { ResolvePublicTenantUseCase } from './resolve-public-tenant.use-case';

@Injectable()
export class VerifyCustomerOtpUseCase {
  constructor(
    private readonly resolveTenant: ResolvePublicTenantUseCase,
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(CUSTOMER_OTP_REPOSITORY) private readonly repository: CustomerOtpRepository,
    @Inject(CUSTOMER_OTP_CRYPTO) private readonly crypto: CustomerOtpCrypto,
  ) {}

  async execute(slug: string, command: VerifyCustomerOtpCommand) {
    const { id: tenantId } = await this.resolveTenant.execute(slug);
    const { phoneE164, code } = command.props;
    const result = await this.unitOfWork.runInTenantTransaction(tenantId, async () => {
      await this.repository.lock(tenantId, phoneE164);
      const now = new Date();
      const challenge = await this.repository.findActive(tenantId, phoneE164, now);
      if (!challenge || challenge.attempts >= challenge.maxAttempts) {
        return null;
      }

      const actual = this.crypto.hash(tenantId, phoneE164, challenge.id, code);
      if (!this.crypto.matches(challenge.codeHash, actual)) {
        await this.repository.recordAttempt(tenantId, challenge.id);
        return null;
      }

      const customerId = await this.repository.findCustomerId(tenantId, phoneE164);
      if (!customerId) {
        return null;
      }
      const token = this.crypto.sign({ tenantId, customerId, phoneE164 });
      await this.repository.recordAttempt(tenantId, challenge.id, now);
      return token;
    });

    if (!result) {
      throw new UnauthorizedError('Código inválido ou expirado.');
    }
    return result;
  }
}
