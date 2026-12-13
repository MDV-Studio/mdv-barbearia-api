import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../../../../shared/infra/prisma/prisma.service';
import type { AppointmentQuery } from '../../../domain/interfaces/appointment-query.interface';
import type { AppointmentReader } from '../../../domain/repositories/appointment-reader.repository';
import { AppointmentSummaryMapper } from '../mappers/appointment-summary.mapper';

function detailSelect(tenantId: string) {
  return {
    ...AppointmentSummaryMapper.select,
    createdAt: true,
    customer: { select: { id: true, name: true, phoneE164: true } },
    items: {
      where: { tenantId },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: {
        id: true, serviceId: true, serviceName: true, durationMin: true,
        isExtra: true, priceGrossCents: true, priceNetCents: true, discountCents: true,
      },
    },
    payments: {
      where: { tenantId },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: {
        id: true, method: true, channel: true, status: true,
        reconciliationStatus: true, grossCents: true, paidAt: true, createdAt: true, receiptUrl: true,
      },
    },
  } as const satisfies Prisma.AppointmentSelect;
}

type DetailRow = Prisma.AppointmentGetPayload<{ select: ReturnType<typeof detailSelect> }>;

@Injectable()
export class AppointmentReaderPrismaRepository implements AppointmentReader {
  constructor(private readonly prisma: PrismaService) {}

  async list(tenantId: string, query: AppointmentQuery) {
    const rows = await this.prisma.client.appointment.findMany({
      where: {
        tenantId,
        professionalId: query.professionalId,
        startsAt: { lt: new Date(query.startsBefore) },
        endsAt: { gt: new Date(query.endsAfter) },
      },
      orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
      select: AppointmentSummaryMapper.select,
    });
    return rows.map(AppointmentSummaryMapper.toDomain);
  }

  async detail(tenantId: string, id: string, professionalId?: string, customerId?: string) {
    const db = this.prisma.client;
    const row = await db.appointment.findUnique({
      where: { id, tenantId, professionalId, customerId },
      select: detailSelect(tenantId),
    });
    if (!row) {
      return null;
    }

    const events = await this.events(tenantId, [id]);
    return this.toDetail(row, events);
  }

  async listForCustomer(tenantId: string, customerId: string) {
    const rows = await this.prisma.client.appointment.findMany({
      where: { tenantId, customerId },
      orderBy: [{ startsAt: 'desc' }, { id: 'desc' }],
      select: detailSelect(tenantId),
    });
    if (!rows.length) {
      return [];
    }
    const eventsByAppointment = new Map<string, { action: string; createdAt: Date }[]>();
    for (const event of await this.events(tenantId, rows.map(({ id }) => id))) {
      const group = eventsByAppointment.get(event.entityId) ?? [];
      group.push(event);
      eventsByAppointment.set(event.entityId, group);
    }
    return rows.map((row) => this.toDetail(row, eventsByAppointment.get(row.id) ?? []));
  }

  private events(tenantId: string, appointmentIds: string[]) {
    return this.prisma.client.auditLog.findMany({
      where: { tenantId, entity: 'appointment', entityId: { in: appointmentIds } },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: { entityId: true, action: true, createdAt: true },
    });
  }

  private toDetail(row: DetailRow, events: { action: string; createdAt: Date }[]) {
    const { createdAt, customer, items, payments, ...summary } = row;
    return {
      ...AppointmentSummaryMapper.toDomain(summary),
      customer,
      items,
      payments: payments.map((payment) => ({
        id: payment.id,
        method: payment.method,
        channel: payment.channel,
        status: payment.status,
        reconciliationStatus: payment.reconciliationStatus,
        grossCents: payment.grossCents,
        receiptUrl: payment.receiptUrl,
        paidAt: payment.paidAt?.toISOString() ?? null,
      })),
      timeline: [
        { action: 'appointment.created', occurredAt: createdAt.toISOString() },
        ...events.filter(({ action }) => action !== 'appointment.created')
          .map(({ action, createdAt }) => ({ action, occurredAt: createdAt.toISOString() })),
        ...payments.map((payment) => ({
          action: `payment.${payment.status}`,
          occurredAt: (payment.paidAt ?? payment.createdAt).toISOString(),
        })),
      ].sort((left, right) => left.occurredAt.localeCompare(right.occurredAt)),
      remainingCents: Math.max(0, summary.totalNetCents - summary.paidTotalCents),
    };
  }
}
