import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { UNIT_OF_WORK, type UnitOfWork } from '../../../../shared/domain/ports';
import { resolveUserPermissions } from '../../../../shared/domain/security/resolve-user-permissions';
import { InvalidCredentialsError, UserInactiveError } from '../../domain/errors';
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
import type { LoginCommand } from '../commands';
import type { AuthSessionOutput } from '../interfaces';

@Injectable()
export class LoginUseCase {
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
    command: LoginCommand,
    metadata?: RequestMetadata,
  ): Promise<AuthSessionOutput> {
    const { tenantSlug, email, password } = command.props;

    const tenantId = await this.authUserRepository.findTenantIdBySlug(tenantSlug);
    if (!tenantId) {
      throw new InvalidCredentialsError();
    }

    const refresh = this.tokenProvider.generateOpaqueRefreshToken(tenantId);

    const user = await this.unitOfWork.runInTenantTransaction(tenantId, async () => {
      const foundUser = await this.authUserRepository.findByEmail(tenantId, email, true);
      if (!foundUser) {
        throw new InvalidCredentialsError();
      }

      if (!foundUser.active) {
        throw new UserInactiveError();
      }

      const passwordMatches = await this.passwordHasher.verify(
        foundUser.passwordHash,
        password,
      );
      if (!passwordMatches) {
        throw new InvalidCredentialsError();
      }

      await this.refreshTokenRepository.create({
        id: randomUUID(),
        tenantId,
        userId: foundUser.id,
        familyId: randomUUID(),
        tokenHash: refresh.tokenHash,
        expiresAt: refresh.expiresAt,
        userAgent: metadata?.userAgent,
        ipAddress: metadata?.ipAddress,
      });

      return foundUser;
    });

    const signed = this.tokenProvider.signStaffAccessToken({
      userId: user.id,
      tenantId: user.tenantId,
      role: user.role,
      professionalId: user.professionalId,
      canRegisterPayments: user.canRegisterPayments,
    });

    return {
      accessToken: signed.accessToken,
      expiresInSeconds: signed.expiresInSeconds,
      refreshToken: refresh.rawToken,
      refreshTokenExpiresAt: refresh.expiresAt,
      user: {
        id: user.id,
        tenantId: user.tenantId,
        email: user.email,
        role: user.role,
        professionalId: user.professionalId,
        canRegisterPayments: user.canRegisterPayments,
        permissions: resolveUserPermissions(user.role, user.canRegisterPayments),
      },
    };
  }
}
