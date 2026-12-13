import { createHash } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { UNIT_OF_WORK, type UnitOfWork } from '../../../../shared/domain/ports';
import { PASSWORD_RESET_MAILER, type PasswordResetMailer } from '../../domain/gateways/password-reset-mailer.gateway';
import type { PasswordResetJob } from '../../domain/interfaces/password-reset-job.interface';
import { AUTH_USER_REPOSITORY, type AuthUserRepository } from '../../domain/repositories';
import { PASSWORD_RESET_REPOSITORY, type PasswordResetRepository } from '../../domain/repositories/password-reset.repository';

@Injectable()
export class DeliverPasswordResetUseCase {
  constructor(
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(AUTH_USER_REPOSITORY) private readonly users: AuthUserRepository,
    @Inject(PASSWORD_RESET_REPOSITORY) private readonly resets: PasswordResetRepository,
    @Inject(PASSWORD_RESET_MAILER) private readonly mailer: PasswordResetMailer,
  ) {}

  async execute(job: PasswordResetJob): Promise<void> {
    const expiresAt = new Date(job.expiresAt);
    if (!this.mailer.isConfigured() || expiresAt.getTime() <= Date.now()) {
      return;
    }
    const tenantId = await this.users.findTenantIdBySlug(job.tenantSlug);
    if (!tenantId) {
      return;
    }
    const tokenHash = createHash('sha256').update(job.token).digest('hex');
    const recipient = await this.unitOfWork.runInTenantTransaction(tenantId, async () => {
      const user = await this.users.findByEmail(tenantId, job.email, true);
      const now = new Date();
      if (!user?.active || expiresAt <= now) {
        return null;
      }
      const issued = await this.resets.issue(tenantId, user.id, tokenHash, expiresAt, now);
      return issued ? user.email : null;
    });

    if (recipient) {
      await this.mailer.send(recipient, job.tenantSlug, job.token);
    }
  }
}
