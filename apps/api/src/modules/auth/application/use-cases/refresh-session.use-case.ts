import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { UNIT_OF_WORK, type UnitOfWork } from '../../../../shared/domain/ports';
import { resolveUserPermissions } from '../../../../shared/domain/security/resolve-user-permissions';
import {
  InvalidTokenError,
  TokenReuseDetectedError,
  UserInactiveError,
} from '../../domain/errors';
import { TOKEN_PROVIDER, type TokenProvider } from '../../domain/gateways';
import type { RequestMetadata } from '../../domain/interfaces';
import {
  AUTH_USER_REPOSITORY,
  REFRESH_TOKEN_REPOSITORY,
  type AuthUserRepository,
  type RefreshTokenRepository,
} from '../../domain/repositories';
import type { RefreshSessionCommand } from '../commands';
import type { AuthSessionOutput } from '../interfaces';

@Injectable()
export class RefreshSessionUseCase {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
    @Inject(AUTH_USER_REPOSITORY)
    private readonly authUserRepository: AuthUserRepository,
    @Inject(REFRESH_TOKEN_REPOSITORY)
    private readonly refreshTokenRepository: RefreshTokenRepository,
    @Inject(TOKEN_PROVIDER)
    private readonly tokenProvider: TokenProvider,
  ) {}

  async execute(
    command: RefreshSessionCommand,
    metadata?: RequestMetadata,
  ): Promise<AuthSessionOutput> {
    const { refreshToken } = command.props;
    const tenantId =
      this.tokenProvider.extractTenantIdFromRefreshToken(refreshToken);

    if (!tenantId) {
      throw new InvalidTokenError();
    }

    const tokenHash = this.tokenProvider.hashRefreshToken(refreshToken);
    const nextRefresh = this.tokenProvider.generateOpaqueRefreshToken(tenantId);

    const user = await this.unitOfWork.runInTenantTransaction(tenantId, async () => {
      const initialToken =
        await this.refreshTokenRepository.findByTokenHash(tokenHash);

      if (!initialToken) {
        throw new InvalidTokenError();
      }

      const foundUser = await this.authUserRepository.findById(
        tenantId,
        initialToken.userId,
        true,
      );
      const storedToken = await this.refreshTokenRepository.findByTokenHash(tokenHash);
      if (!storedToken) {
        throw new InvalidTokenError();
      }

      if (storedToken.isRevoked()) {
        await this.refreshTokenRepository.revokeFamily(storedToken.familyId);
        return new TokenReuseDetectedError();
      }

      if (storedToken.isExpired()) {
        await this.refreshTokenRepository.revokeById(storedToken.id);
        return new InvalidTokenError('Sessão expirada. Faça login novamente.');
      }

      if (!foundUser) {
        await this.refreshTokenRepository.revokeFamily(storedToken.familyId);
        return new InvalidTokenError();
      }

      if (!foundUser.active) {
        await this.refreshTokenRepository.revokeFamily(storedToken.familyId);
        return new UserInactiveError();
      }

      const nextTokenId = randomUUID();

      await this.refreshTokenRepository.create({
        id: nextTokenId,
        tenantId,
        userId: foundUser.id,
        familyId: storedToken.familyId,
        tokenHash: nextRefresh.tokenHash,
        expiresAt: nextRefresh.expiresAt,
        userAgent: metadata?.userAgent,
        ipAddress: metadata?.ipAddress,
      });

      await this.refreshTokenRepository.revokeById(storedToken.id, nextTokenId);

      return foundUser;
    });

    if (user instanceof Error) {
      throw user;
    }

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
      refreshToken: nextRefresh.rawToken,
      refreshTokenExpiresAt: nextRefresh.expiresAt,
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
