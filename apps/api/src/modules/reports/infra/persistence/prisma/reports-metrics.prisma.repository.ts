import type {
  PaymentChannel,
  PaymentMethod,
  ReconciliationStatus,
} from '@mdv-barbearia-api/shared';
import { Injectable } from '@nestjs/common';
import {
  AppointmentStatus as PrismaAppointmentStatus,
  PaymentStatus as PrismaPaymentStatus,
  TenantStatus as PrismaTenantStatus,
} from '@prisma/client';
import { PrismaService } from '../../../../../shared/infra/prisma/prisma.service';
import type {
  RawCompletedAppointment,
  RawPaidPayment,
  TenantScheduleTarget,
} from '../../../domain/interfaces';
import type { ReportsMetricsRepository } from '../../../domain/repositories';

@Injectable()
export class ReportsMetricsPrismaRepository
  implements ReportsMetricsRepository
{
  constructor(private readonly prisma: PrismaService) {}

  async findActiveTenantTargets(): Promise<TenantScheduleTarget[]> {
    const tenants = await this.prisma.client.tenant.findMany({
      where: {
        status: {
          in: [PrismaTenantStatus.trial, PrismaTenantStatus.active],
        },
      },
      select: {
        id: true,
        timezone: true,
      },
    });

    return tenants.map((tenant) => ({
      tenantId: tenant.id,
      timezone: tenant.timezone,
      professionalIds: [],
    }));
  }

  async findTenantTimezone(tenantId: string): Promise<string | null> {
    const tenant = await this.prisma.client.tenant.findUnique({
      where: { id: tenantId },
      select: { timezone: true },
    });

    return tenant?.timezone ?? null;
  }

  async findActiveProfessionalIds(tenantId: string): Promise<string[]> {
    const professionals = await this.prisma.client.professional.findMany({
      where: {
        tenantId,
        active: true,
      },
      select: { id: true },
    });

    return professionals.map((professional) => professional.id);
  }

  async findCompletedAppointments(
    tenantId: string,
    rangeStart: Date,
    rangeEnd: Date,
    professionalId: string | null,
  ): Promise<RawCompletedAppointment[]> {
    const rows = await this.prisma.client.appointment.findMany({
      where: {
        tenantId,
        status: PrismaAppointmentStatus.completed,
        startsAt: {
          gte: rangeStart,
          lt: rangeEnd,
        },
        ...(professionalId ? { professionalId } : {}),
      },
      select: {
        id: true,
        customerId: true,
        professionalId: true,
        startsAt: true,
        totalGrossCents: true,
        totalDiscountCents: true,
        manualDiscountCents: true,
        items: {
          select: {
            serviceId: true,
            serviceName: true,
            priceGrossCents: true,
            priceNetCents: true,
          },
        },
      },
    });

    return rows.map((row) => ({
      id: row.id,
      customerId: row.customerId,
      professionalId: row.professionalId,
      startsAt: row.startsAt,
      totalGrossCents: row.totalGrossCents,
      totalDiscountCents: row.totalDiscountCents,
      manualDiscountCents: row.manualDiscountCents,
      items: row.items.map((item) => ({
        serviceId: item.serviceId,
        serviceName: item.serviceName,
        priceGrossCents: item.priceGrossCents,
        priceNetCents: item.priceNetCents,
      })),
    }));
  }

  async findPaidPayments(
    tenantId: string,
    rangeStart: Date,
    rangeEnd: Date,
    professionalId: string | null,
  ): Promise<RawPaidPayment[]> {
    const rows = await this.prisma.client.payment.findMany({
      where: {
        tenantId,
        status: PrismaPaymentStatus.paid,
        paidAt: {
          gte: rangeStart,
          lt: rangeEnd,
        },
        ...(professionalId
          ? {
              appointment: {
                professionalId,
              },
            }
          : {}),
      },
      select: {
        id: true,
        appointmentId: true,
        channel: true,
        method: true,
        reconciliationStatus: true,
        grossCents: true,
        pspFeeCents: true,
        platformFeeCents: true,
        netCents: true,
        paidAt: true,
        createdAt: true,
      },
    });

    return rows.map((row) => ({
      id: row.id,
      appointmentId: row.appointmentId,
      channel: row.channel as PaymentChannel,
      method: row.method as PaymentMethod,
      reconciliationStatus: row.reconciliationStatus as ReconciliationStatus,
      grossCents: row.grossCents,
      pspFeeCents: row.pspFeeCents,
      platformFeeCents: row.platformFeeCents,
      netCents: row.netCents,
      paidAt: row.paidAt ?? row.createdAt,
    }));
  }
}
