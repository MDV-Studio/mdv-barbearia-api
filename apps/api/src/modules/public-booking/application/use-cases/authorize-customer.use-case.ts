import { Inject, Injectable } from '@nestjs/common';
import { UnauthorizedError } from '../../../../shared/domain/errors';
import { CUSTOMER_OTP_CRYPTO, type CustomerOtpCrypto } from '../../domain/gateways/customer-otp-crypto.gateway';
import { ResolvePublicTenantUseCase } from './resolve-public-tenant.use-case';

@Injectable()
export class AuthorizeCustomerUseCase {
  constructor(
    private readonly resolveTenant: ResolvePublicTenantUseCase,
    @Inject(CUSTOMER_OTP_CRYPTO) private readonly crypto: CustomerOtpCrypto,
  ) {}

  async execute(slug: string, authorization?: string) {
    const identity = this.crypto.verify(authorization);
    if (!identity) {
      throw new UnauthorizedError('Sessão do cliente inválida ou expirada.');
    }
    const tenant = await this.resolveTenant.execute(slug);
    if (tenant.id !== identity.tenantId) {
      throw new UnauthorizedError('Sessão do cliente inválida ou expirada.');
    }
    return { ...identity, timezone: tenant.timezone };
  }
}
