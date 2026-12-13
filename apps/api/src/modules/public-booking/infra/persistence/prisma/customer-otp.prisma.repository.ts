import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../../shared/infra/prisma/prisma.service';
import type { CustomerOtpRepository } from '../../../domain/repositories/customer-otp.repository';

@Injectable()
export class CustomerOtpPrismaRepository implements CustomerOtpRepository {
  constructor(private readonly prisma: PrismaService) {}

  async lock(tenantId: string, phoneE164: string) {
    const scope = `customer-otp:${tenantId}:${phoneE164}`;
    await this.prisma.client.$queryRaw`
      SELECT true AS locked FROM pg_advisory_xact_lock(hashtextextended(${scope}, 0))
    `;
  }

  async findCustomerId(tenantId: string, phoneE164: string) {
    const customer = await this.prisma.client.customer.findUnique({
      where: { tenantId_phoneE164: { tenantId, phoneE164 } },
      select: { id: true },
    });
    return customer?.id ?? null;
  }

  async replace(tenantId: string, phoneE164: string, id: string, codeHash: string, expiresAt: Date) {
    const db = this.prisma.client.otpCode;
    const now = new Date();
    await db.updateMany({
      where: { tenantId, phoneE164, consumedAt: null, expiresAt: { gt: now } },
      data: { consumedAt: now },
    });
    await db.create({ data: { id, tenantId, phoneE164, codeHash, expiresAt } });
  }

  findActive(tenantId: string, phoneE164: string, now: Date) {
    return this.prisma.client.otpCode.findFirst({
      where: { tenantId, phoneE164, consumedAt: null, expiresAt: { gt: now } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: { id: true, codeHash: true, attempts: true, maxAttempts: true },
    });
  }

  async recordAttempt(tenantId: string, id: string, consumedAt?: Date) {
    await this.prisma.client.otpCode.update({
      where: { tenantId, id },
      data: { attempts: { increment: 1 }, consumedAt },
    });
  }
}
