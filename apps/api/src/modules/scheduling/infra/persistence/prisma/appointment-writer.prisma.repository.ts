import { Injectable } from '@nestjs/common';
import { AppointmentStatus, Prisma } from '@prisma/client';
import type { QuotedItem } from '@mdv-barbearia-api/shared';
import { PrismaService } from '../../../../../shared/infra/prisma/prisma.service';
import { SlotUnavailableError } from '../../../domain/errors/slot-unavailable.error';
import type { AppointmentWriter } from '../../../domain/repositories/appointment-writer.repository';

@Injectable()
export class AppointmentWriterPrismaRepository implements AppointmentWriter {
  constructor(private readonly prisma: PrismaService) {}

  async lock(tenantId: string, id: string, professionalId?: string, customerId?: string) {
    const db = this.prisma.client;
    const scope = professionalId ? Prisma.sql`AND professional_id = ${professionalId}::uuid` : Prisma.empty;
    const customerScope = customerId ? Prisma.sql`AND customer_id = ${customerId}::uuid` : Prisma.empty;
    const rows = await db.$queryRaw<{ id: string }[]>`
      SELECT id FROM appointments WHERE tenant_id = ${tenantId}::uuid AND id = ${id}::uuid
      ${scope} ${customerScope} FOR UPDATE
    `;
    if (rows.length === 0) {
      return null;
    }
    return db.appointment.findUnique({
      where: { id, tenantId },
      select: {
        id: true, professionalId: true, startsAt: true, endsAt: true, status: true, financialStatus: true,
        totalGrossCents: true, totalNetCents: true, paidTotalCents: true, manualDiscountCents: true,
        manualDiscountReason: true, holdExpiresAt: true,
      },
    });
  }

  async policy(tenantId: string) {
    const tenant = await this.prisma.client.tenant.findUnique({
      where: { id: tenantId },
      select: { timezone: true, settings: { select: {
        minNoticeMinutes: true, maxAdvanceDays: true, requirePaymentToComplete: true,
        receptionManualDiscountLimitCents: true,
      } } },
    });
    return tenant?.settings ? { timezone: tenant.timezone, ...tenant.settings } : null;
  }

  async status(tenantId: string, id: string, status: AppointmentStatus, cancelReason?: string) {
    await this.prisma.client.appointment.update({
      where: { id, tenantId },
      data: {
        status,
        cancelledAt: status === AppointmentStatus.cancelled ? new Date() : undefined,
        cancelReason,
      },
    });
  }

  async reschedule(tenantId: string, id: string, startsAt: Date, endsAt: Date) {
    try {
      await this.prisma.client.$executeRaw`
        UPDATE appointments SET starts_at = ${startsAt}::timestamptz, ends_at = ${endsAt}::timestamptz,
          updated_at = now() WHERE tenant_id = ${tenantId}::uuid AND id = ${id}::uuid
      `;
    } catch (error: unknown) {
      if (error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2010' && error.meta?.code === '23P01') {
        throw new SlotUnavailableError();
      }
      throw error;
    }
  }

  async addItem(tenantId: string, id: string, item: QuotedItem) {
    await this.prisma.client.appointmentItem.create({ data: { ...item, tenantId, appointmentId: id } });
  }

  async updateTotals(tenantId: string, id: string, totals: Parameters<AppointmentWriter['updateTotals']>[2]) {
    await this.prisma.client.appointment.update({ where: { id, tenantId }, data: totals });
  }
}
