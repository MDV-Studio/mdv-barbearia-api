import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { UNIT_OF_WORK, type UnitOfWork } from '../../../../shared/domain/ports';
import { resolveUserPermissions } from '../../../../shared/domain/security/resolve-user-permissions';
import {
  InvalidInviteError,
  UserEmailAlreadyExistsError,
} from '../../domain/errors';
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
  USER_INVITE_REPOSITORY,
  type AuthUserRepository,
  type RefreshTokenRepository,
  type UserInviteRepository,
} from '../../domain/repositories';
import type { AcceptUserInviteCommand } from '../commands';
import type { AuthSessionOutput } from '../interfaces';

@Injectable()
export class AcceptUserInviteUseCase {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
    @Inject(AUTH_USER_REPOSITORY)
    private readonly authUserRepository: AuthUserRepository,
    @Inject(USER_INVITE_REPOSITORY)
    private readonly userInviteRepository: UserInviteRepository,
    @Inject(REFRESH_TOKEN_REPOSITORY)
    private readonly refreshTokenRepository: RefreshTokenRepository,
    @Inject(PASSWORD_HASHER)
    private readonly passwordHasher: PasswordHasher,
    @Inject(TOKEN_PROVIDER)
    private readonly tokenProvider: TokenProvider,
  ) {}

  async execute(
    command: AcceptUserInviteCommand,
    metadata?: RequestMetadata,
  ): Promise<AuthSessionOutput> {
    const { inviteToken, password } = command.props;
    const tenantId =
      this.tokenProvider.extractTenantIdFromRefreshToken(inviteToken);

    if (!tenantId) {
      throw new InvalidInviteError();
    }

    const tokenHash = this.tokenProvider.hashRefreshToken(inviteToken);
    const passwordHash = await this.passwordHasher.hash(password);
    const refresh = this.tokenProvider.generateOpaqueRefreshToken(tenantId);

    const createdUser = await this.unitOfWork.runInTenantTransaction(
      tenantId,
      async () => {
        const invite =
          await this.userInviteRepository.findByTokenHash(tokenHash);

        if (!invite || invite.isAccepted() || invite.isExpired()) {
          throw new InvalidInviteError();
        }

        const existingUser = await this.authUserRepository.findByEmail(
          tenantId,
          invite.email,
        );
        if (existingUser) {
          throw new UserEmailAlreadyExistsError(invite.email);
        }

        const user = await this.authUserRepository.createInvitedUser({
          tenantId,
          email: invite.email,
          passwordHash,
          role: invite.role,
          professionalId: invite.professionalId,
          canRegisterPayments: invite.canRegisterPayments,
        });

        await this.userInviteRepository.markAsAccepted(invite.id);

        await this.refreshTokenRepository.create({
          id: randomUUID(),
          tenantId,
          userId: user.id,
          familyId: randomUUID(),
          tokenHash: refresh.tokenHash,
          expiresAt: refresh.expiresAt,
          userAgent: metadata?.userAgent,
          ipAddress: metadata?.ipAddress,
        });

        return user;
      },
    );

    const signed = this.tokenProvider.signStaffAccessToken({
      userId: createdUser.id,
      tenantId: createdUser.tenantId,
      role: createdUser.role,
      professionalId: createdUser.professionalId,
      canRegisterPayments: createdUser.canRegisterPayments,
    });

    return {
      accessToken: signed.accessToken,
      expiresInSeconds: signed.expiresInSeconds,
      refreshToken: refresh.rawToken,
      refreshTokenExpiresAt: refresh.expiresAt,
      user: {
        id: createdUser.id,
        tenantId: createdUser.tenantId,
        email: createdUser.email,
        role: createdUser.role,
        professionalId: createdUser.professionalId,
        canRegisterPayments: createdUser.canRegisterPayments,
        permissions: resolveUserPermissions(
          createdUser.role,
          createdUser.canRegisterPayments,
        ),
      },
    };
  }
}
