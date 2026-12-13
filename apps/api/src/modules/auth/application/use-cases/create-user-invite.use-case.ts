import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import {
  AUDIT_LOGGER,
  UNIT_OF_WORK,
  type AuditLogger,
  type UnitOfWork,
} from '../../../../shared/domain/ports';
import { UserEmailAlreadyExistsError } from '../../domain/errors';
import { TOKEN_PROVIDER, type TokenProvider } from '../../domain/gateways';
import {
  AUTH_USER_REPOSITORY,
  USER_INVITE_REPOSITORY,
  type AuthUserRepository,
  type UserInviteRepository,
} from '../../domain/repositories';
import type { CreateUserInviteCommand } from '../commands';
import type { CreateUserInviteOutput } from '../interfaces';

@Injectable()
export class CreateUserInviteUseCase {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
    @Inject(AUTH_USER_REPOSITORY)
    private readonly authUserRepository: AuthUserRepository,
    @Inject(USER_INVITE_REPOSITORY)
    private readonly userInviteRepository: UserInviteRepository,
    @Inject(TOKEN_PROVIDER)
    private readonly tokenProvider: TokenProvider,
    @Inject(AUDIT_LOGGER)
    private readonly auditLogger: AuditLogger,
  ) {}

  execute(
    tenantId: string,
    invitedByUserId: string,
    command: CreateUserInviteCommand,
  ): Promise<CreateUserInviteOutput> {
    const {
      email,
      role,
      professionalId,
      canRegisterPayments,
      expiresInHours,
    } = command.props;

    return this.unitOfWork.runInTenantTransaction(tenantId, async () => {
      const existingUser = await this.authUserRepository.findByEmail(
        tenantId,
        email,
      );

      if (existingUser) {
        throw new UserEmailAlreadyExistsError(email);
      }

      const generated = this.tokenProvider.generateOpaqueRefreshToken(tenantId);
      const expiresAt = new Date(Date.now() + expiresInHours * 60 * 60 * 1000);
      const inviteId = randomUUID();

      const invite = await this.userInviteRepository.create({
        id: inviteId,
        tenantId,
        email,
        role,
        professionalId,
        canRegisterPayments,
        tokenHash: generated.tokenHash,
        invitedByUserId,
        expiresAt,
      });

      await this.auditLogger.record({
        tenantId,
        userId: invitedByUserId,
        action: 'USER_INVITE_CREATED',
        entity: 'user_invites',
        entityId: invite.id,
        after: {
          email: invite.email,
          role: invite.role,
          professionalId: invite.professionalId,
          canRegisterPayments: invite.canRegisterPayments,
          expiresAt: invite.expiresAt.toISOString(),
        },
      });

      return {
        id: invite.id,
        tenantId: invite.tenantId,
        email: invite.email,
        role: invite.role,
        professionalId: invite.professionalId,
        canRegisterPayments: invite.canRegisterPayments,
        inviteToken: generated.rawToken,
        expiresAt: invite.expiresAt,
      };
    });
  }
}
