import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../../shared/infra/prisma/prisma.service';
import type { PasswordResetRepository } from '../../../domain/repositories/password-reset.repository';

@Injectable()
export class PasswordResetPrismaRepository implements PasswordResetRepository {
  constructor(private readonly prisma: PrismaService) {}

  find(tenantId: string, tokenHash: string) {
    return this.prisma.client.passwordResetToken.findUnique({
      where: { tenantId, tokenHash },
      select: { userId: true, expiresAt: true, usedAt: true },
    });
  }

  async issue(tenantId: string, userId: string, tokenHash: string, expiresAt: Date, now: Date) {
    const existing = await this.find(tenantId, tokenHash);
    if (existing) {
      return existing.userId === userId && !existing.usedAt && existing.expiresAt > now;
    }

    const db = this.prisma.client.passwordResetToken;
    const newer = await db.findFirst({
      where: { tenantId, userId, expiresAt: { gt: expiresAt } },
      select: { id: true },
    });
    if (newer) {
      return false;
    }
    await db.updateMany({
      where: { tenantId, userId, usedAt: null, expiresAt: { gt: now } },
      data: { usedAt: now },
    });
    await db.create({ data: { tenantId, userId, tokenHash, expiresAt } });
    return true;
  }

  async use(tenantId: string, userId: string, tokenHash: string, now: Date) {
    const used = await this.prisma.client.passwordResetToken.updateMany({
      where: { tenantId, userId, tokenHash, usedAt: null, expiresAt: { gt: now } },
      data: { usedAt: now },
    });
    return used.count === 1;
  }

  async replacePasswordAndRevokeRefresh(tenantId: string, userId: string, passwordHash: string, now: Date) {
    const db = this.prisma.client;
    await db.user.update({ where: { tenantId, id: userId }, data: { passwordHash } });
    await db.refreshToken.updateMany({ where: { tenantId, userId, revokedAt: null }, data: { revokedAt: now } });
    await db.passwordResetToken.updateMany({
      where: { tenantId, userId, usedAt: null, expiresAt: { gt: now } },
      data: { usedAt: now },
    });
  }
}
