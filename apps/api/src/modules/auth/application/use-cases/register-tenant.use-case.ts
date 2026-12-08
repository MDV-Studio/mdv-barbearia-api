import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { UNIT_OF_WORK, type UnitOfWork } from '../../../../shared/domain/ports';
import { resolveUserPermissions } from '../../../../shared/domain/security/resolve-user-permissions';
import { TenantSlugAlreadyExistsError } from '../../domain/errors';
import {
  PASSWORD_HASHER,
  TOKEN_PROVIDER,
  type PasswordHasher,
  type TokenProvider,
} from '../../domain/gateways';
import type { RequestMetadata } from '../../domain/interfaces';
import {
  AUTH_USER_REPOSITORY,
  REFRESH_TOKEN_REPOSITORY,
  type AuthUserRepository,
  type RefreshTokenRepository,
} from '../../domain/repositories';
import type { RegisterTenantCommand } from '../commands';
import type { AuthSessionOutput } from '../interfaces';

@Injectable()
export class RegisterTenantUseCase {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
    @Inject(AUTH_USER_REPOSITORY)
    private readonly authUserRepository: AuthUserRepository,
    @Inject(REFRESH_TOKEN_REPOSITORY)
    private readonly refreshTokenRepository: RefreshTokenRepository,
    @Inject(PASSWORD_HASHER)
    private readonly passwordHasher: PasswordHasher,
    @Inject(TOKEN_PROVIDER)
    private readonly tokenProvider: TokenProvider,
  ) {}

  async execute(
    command: RegisterTenantCommand,
    metadata?: RequestMetadata,
  ): Promise<AuthSessionOutput> {
    const { tenantName, slug, ownerEmail, password, timezone } = command.props;

    const existingTenantId = await this.authUserRepository.findTenantIdBySlug(slug);
    if (existingTenantId) {
      throw new TenantSlugAlreadyExistsError(slug);
    }

    const tenantId = randomUUID();
    const passwordHash = await this.passwordHasher.hash(password);
    const refresh = this.tokenProvider.generateOpaqueRefreshToken(tenantId);

    const owner = await this.unitOfWork.runInTenantTransaction(tenantId, async () => {
      const createdOwner = await this.authUserRepository.createTenantWithOwner({
        tenantId,
        tenantName,
        slug,
        timezone,
        ownerEmail,
        passwordHash,
      });

      await this.refreshTokenRepository.create({
        id: randomUUID(),
        tenantId,
        userId: createdOwner.id,
        familyId: randomUUID(),
        tokenHash: refresh.tokenHash,
        expiresAt: refresh.expiresAt,
        userAgent: metadata?.userAgent,
        ipAddress: metadata?.ipAddress,
      });

      return createdOwner;
    });

    const signed = this.tokenProvider.signStaffAccessToken({
      userId: owner.id,
      tenantId: owner.tenantId,
      role: owner.role,
      professionalId: owner.professionalId,
      canRegisterPayments: owner.canRegisterPayments,
    });

    return {
      accessToken: signed.accessToken,
      expiresInSeconds: signed.expiresInSeconds,
      refreshToken: refresh.rawToken,
      refreshTokenExpiresAt: refresh.expiresAt,
      user: {
        id: owner.id,
        tenantId: owner.tenantId,
        email: owner.email,
        role: owner.role,
        professionalId: owner.professionalId,
        canRegisterPayments: owner.canRegisterPayments,
        permissions: resolveUserPermissions(owner.role, owner.canRegisterPayments),
      },
    };
  }
}
