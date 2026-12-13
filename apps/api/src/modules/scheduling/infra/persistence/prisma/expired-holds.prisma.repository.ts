import { Injectable } from '@nestjs/common';
import { AppointmentStatus } from '@prisma/client';
import { PrismaService } from '../../../../../shared/infra/prisma/prisma.service';
import type { ExpiredHoldsRepository } from '../../../domain/repositories/expired-holds.repository';

export const RECOVERY_BATCH_SIZE = 100;

@Injectable()
export class ExpiredHoldsPrismaRepository implements ExpiredHoldsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async tenantIds(after?: string) {
    const rows = await this.prisma.client.tenant.findMany({
      where: after ? { id: { gt: after } } : undefined,
      select: { id: true },
      orderBy: { id: 'asc' },
      take: RECOVERY_BATCH_SIZE,
    });
    return rows.map(({ id }) => id);
  }

  async findExpired(tenantId: string, now: Date) {
    const rows = await this.prisma.client.appointment.findMany({
      where: { tenantId, status: AppointmentStatus.hold, holdExpiresAt: { lte: now } },
      orderBy: [{ holdExpiresAt: 'asc' }, { id: 'asc' }],
      select: { id: true },
      take: RECOVERY_BATCH_SIZE,
    });
    return rows.map(({ id: appointmentId }) => ({ tenantId, appointmentId }));
  }
}
