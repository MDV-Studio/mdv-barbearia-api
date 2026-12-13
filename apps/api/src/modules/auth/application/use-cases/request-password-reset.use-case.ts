import { randomBytes } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { PASSWORD_RESET_QUEUE, type PasswordResetQueue } from '../../domain/gateways/password-reset-queue.gateway';
import { PASSWORD_RESET_RATE_LIMIT, type PasswordResetRateLimit } from '../../domain/gateways/password-reset-rate-limit.gateway';
import type { RequestPasswordResetCommand } from '../commands/request-password-reset.command';

@Injectable()
export class RequestPasswordResetUseCase {
  constructor(
    @Inject(PASSWORD_RESET_QUEUE) private readonly queue: PasswordResetQueue,
    @Inject(PASSWORD_RESET_RATE_LIMIT) private readonly rateLimit: PasswordResetRateLimit,
  ) {}

  async execute(command: RequestPasswordResetCommand, ip: string) {
    const { tenantSlug, email } = command.props;
    if (!await this.rateLimit.allows(tenantSlug, email, ip)) {
      return;
    }

    await this.queue.enqueue({
      tenantSlug,
      email,
      token: randomBytes(32).toString('base64url'),
      expiresAt: new Date(Date.now() + 30 * 60_000).toISOString(),
    });
  }
}
