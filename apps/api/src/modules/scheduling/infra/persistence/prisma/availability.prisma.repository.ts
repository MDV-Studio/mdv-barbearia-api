import { PaymentMethod } from '@mdv-barbearia-api/shared';
import { Injectable } from '@nestjs/common';
import { AppointmentStatus } from '@prisma/client';
import { PrismaService } from '../../../../../shared/infra/prisma/prisma.service';
import type { AvailabilityRepository } from '../../../domain/repositories/availability.repository';
import { DAY_MS, SchedulingCalendar } from '../../../domain/services/scheduling-calendar';

@Injectable()
export class AvailabilityPrismaRepository implements AvailabilityRepository {
  constructor(private readonly prisma: PrismaService) {}

  async settings(tenantId: string, professionalId: string, serviceIds: string[]) {
    const db = this.prisma.client;
    const [tenant, professional] = await Promise.all([
      db.tenant.findUnique({
        where: { id: tenantId },
        select: {
          timezone: true,
          settings: { select: {
            minNoticeMinutes: true, maxAdvanceDays: true, holdMinutes: true,
            defaultPrepayDiscountPercent: true, prepayDiscountMethods: true, prepayDiscountPixPercent: true,
          } },
        },
      }),
      db.professional.findUnique({
        where: { id: professionalId, tenantId, active: true },
        select: {
          professionalServices: {
            where: {
              tenantId,
              serviceId: { in: serviceIds },
              service: { tenantId, active: true },
            },
            select: {
              serviceId: true,
              durationOverrideMin: true,
              priceOverrideCents: true,
              service: { select: {
                name: true,
                durationMin: true,
                priceCents: true,
                prepayDiscountMode: true,
                prepayDiscountPercent: true,
              } },
            },
          },
        },
      }),
    ]);

    if (!tenant?.settings || !professional ||
        professional.professionalServices.length !== new Set(serviceIds).size) {
      return null;
    }

    const byServiceId = new Map(professional.professionalServices.map((link) => [link.serviceId, link]));
    const items = serviceIds.map((serviceId) => {
      const { service, durationOverrideMin, priceOverrideCents } = byServiceId.get(serviceId)!;
      return {
        serviceId,
        serviceName: service.name,
        durationMin: durationOverrideMin ?? service.durationMin,
        priceGrossCents: priceOverrideCents ?? service.priceCents,
        prepayDiscountMode: service.prepayDiscountMode,
        prepayDiscountPercent: service.prepayDiscountPercent?.toNumber() ?? null,
      };
    });
    const { defaultPrepayDiscountPercent, prepayDiscountMethods, prepayDiscountPixPercent, ...rules } = tenant.settings;
    return {
      timezone: tenant.timezone,
      ...rules,
      durationMin: items.reduce((total, item) => total + item.durationMin, 0),
      items,
      pricing: {
        defaultPrepayDiscountPercent: defaultPrepayDiscountPercent.toNumber(),
        prepayDiscountPixPercent: prepayDiscountPixPercent?.toNumber() ?? null,
        prepayDiscountMethods: Object.values(PaymentMethod).filter((method) => prepayDiscountMethods.includes(method)),
      },
    };
  }

  async day(tenantId: string, professionalId: string, date: string, timezone: string, excludedAppointmentId?: string) {
    const db = this.prisma.client;
    const calendar = new SchedulingCalendar(timezone);
    const dateMs = Date.parse(date);
    const startsAt = new Date(calendar.dayStart(date));
    const nextDate = new Date(dateMs + DAY_MS).toISOString().slice(0, 10);
    const endsAt = new Date(calendar.dayStart(nextDate));
    const overlaps = { startsAt: { lt: endsAt }, endsAt: { gt: startsAt } };
    const select = { startsAt: true, endsAt: true };
    const [workingHours, timeOff, appointments] = await Promise.all([
      db.workingHour.findUnique({
        where: { tenantId_professionalId_weekday: {
          tenantId,
          professionalId,
          weekday: new Date(dateMs).getUTCDay(),
        } },
        select: { startTime: true, endTime: true, breakStart: true, breakEnd: true },
      }),
      db.timeOff.findMany({ where: { tenantId, professionalId, ...overlaps }, select }),
      db.appointment.findMany({
        where: {
          tenantId,
          professionalId,
          id: excludedAppointmentId ? { not: excludedAppointmentId } : undefined,
          ...overlaps,
          status: { in: [AppointmentStatus.hold, AppointmentStatus.confirmed, AppointmentStatus.in_progress] },
        },
        select,
      }),
    ]);

    return {
      workingHours,
      blocked: [...timeOff, ...appointments].map((interval) => ({
        startsAt: interval.startsAt.toISOString(),
        endsAt: interval.endsAt.toISOString(),
      })),
    };
  }
}
