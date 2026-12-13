import { createHash } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { AUDIT_LOGGER, UNIT_OF_WORK, type AuditLogger, type UnitOfWork } from '../../../../shared/domain/ports';
import { InvalidTokenError } from '../../domain/errors';
import { PASSWORD_HASHER, type PasswordHasher } from '../../domain/gateways';
import { AUTH_USER_REPOSITORY, type AuthUserRepository } from '../../domain/repositories';
import { PASSWORD_RESET_REPOSITORY, type PasswordResetRepository } from '../../domain/repositories/password-reset.repository';
import type { ConfirmPasswordResetCommand } from '../commands/confirm-password-reset.command';

@Injectable()
export class ConfirmPasswordResetUseCase {
  constructor(
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(AUTH_USER_REPOSITORY) private readonly users: AuthUserRepository,
    @Inject(PASSWORD_RESET_REPOSITORY) private readonly resets: PasswordResetRepository,
    @Inject(PASSWORD_HASHER) private readonly passwordHasher: PasswordHasher,
    @Inject(AUDIT_LOGGER) private readonly audit: AuditLogger,
  ) {}

  async execute(command: ConfirmPasswordResetCommand) {
    const { tenantSlug, token, newPassword } = command.props;
    const tenantId = await this.users.findTenantIdBySlug(tenantSlug);
    if (!tenantId) {
      throw new InvalidTokenError('Link de recuperação inválido ou expirado.');
    }
    const tokenHash = createHash('sha256').update(token).digest('hex');
    await this.unitOfWork.runInTenantTransaction(tenantId, async () => {
      const reset = await this.resets.find(tenantId, tokenHash);
      if (!reset || reset.usedAt || reset.expiresAt.getTime() <= Date.now()) {
        throw new InvalidTokenError('Link de recuperação inválido ou expirado.');
      }

      const user = await this.users.findById(tenantId, reset.userId, true);
      const now = new Date();
      if (!user?.active || !await this.resets.use(tenantId, user.id, tokenHash, now)) {
        throw new InvalidTokenError('Link de recuperação inválido ou expirado.');
      }

      const passwordHash = await this.passwordHasher.hash(newPassword);
      await this.resets.replacePasswordAndRevokeRefresh(tenantId, user.id, passwordHash, now);
      await this.audit.record({
        tenantId, userId: user.id, entity: 'user', entityId: user.id, action: 'AUTH_PASSWORD_RESET',
      });
    });
  }
}
