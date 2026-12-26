import { PaymentMethod, resolveDiscountPercent } from '@mdv-barbearia-api/shared';
import { Injectable } from '@nestjs/common';
import { AppointmentSource, TenantStatus } from '@prisma/client';
import { PrismaService } from '../../../../../shared/infra/prisma/prisma.service';
import type { PublicTenant } from '../../../domain/interfaces/public-tenant.interface';
import type { PublicBookingRepository } from '../../../domain/repositories/public-booking.repository';

@Injectable()
export class PublicBookingPrismaRepository implements PublicBookingRepository {
  constructor(private readonly prisma: PrismaService) {}

  findTenant(slug: string) {
    return this.prisma.client.tenant.findUnique({
      where: {
        slug,
        OR: [
          { status: TenantStatus.active },
          { status: TenantStatus.trial, OR: [{ trialEndsAt: null }, { trialEndsAt: { gt: new Date() } }] },
        ],
      },
      select: { id: true, name: true, slug: true, timezone: true },
    });
  }

  async listActiveSlugs(): Promise<string[]> {
    const rows = await this.prisma.client.tenant.findMany({
      where: {
        OR: [
          { status: TenantStatus.active },
          { status: TenantStatus.trial, OR: [{ trialEndsAt: null }, { trialEndsAt: { gt: new Date() } }] },
        ],
      },
      orderBy: { slug: 'asc' },
      select: { slug: true },
    });
    return rows.map(({ slug }) => slug);
  }

  async storefront(tenant: PublicTenant) {
    const db = this.prisma.client;
    const tenantId = tenant.id;
    const [profile, settings, services, professionals] = await Promise.all([
      db.tenantProfile.findUnique({
        where: { tenantId },
        select: {
          description: true, address: true, city: true, state: true, postalCode: true, latitude: true, longitude: true,
          whatsappNumber: true, instagramUrl: true, openingHours: true, logoUrl: true, coverUrl: true, gallery: true,
        },
      }),
      db.tenantSettings.findUnique({
        where: { tenantId },
        select: {
          prepayDiscountMethods: true,
          defaultPrepayDiscountPercent: true,
          prepayDiscountPixPercent: true,
          holdMinutes: true,
          maxAdvanceDays: true,
          minNoticeMinutes: true,
          cancelDeadlineHours: true,
        },
      }),
      db.service.findMany({
        where: { tenantId, active: true },
        orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
        select: {
          id: true, name: true, description: true, category: true, durationMin: true, priceCents: true,
          prepayDiscountMode: true, prepayDiscountPercent: true,
        },
      }),
      db.professional.findMany({
        where: { tenantId, active: true },
        orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
        select: { id: true, name: true, bio: true, photoUrl: true, professionalServices: {
          where: { tenantId, service: { tenantId, active: true } },
          orderBy: { serviceId: 'asc' },
          select: { serviceId: true },
        } },
      }),
    ]);
    const eligibleMethods = [PaymentMethod.PIX, PaymentMethod.CREDIT_CARD]
      .filter((method) => settings?.prepayDiscountMethods.includes(method));
    const pricing = {
      defaultPrepayDiscountPercent: settings?.defaultPrepayDiscountPercent.toNumber() ?? 0,
      prepayDiscountPixPercent: settings?.prepayDiscountPixPercent?.toNumber() ?? null,
      prepayDiscountMethods: eligibleMethods,
    };
    let maxPercent = 0;
    const publicServices = services.map(({ prepayDiscountPercent, ...service }) => {
      const item = {
        serviceId: service.id, serviceName: service.name, durationMin: service.durationMin,
        priceGrossCents: service.priceCents, prepayDiscountMode: service.prepayDiscountMode,
        prepayDiscountPercent: prepayDiscountPercent?.toNumber() ?? null,
      };
      const percent = Math.max(0, ...eligibleMethods.map((method) => resolveDiscountPercent(item, method, pricing)));
      maxPercent = Math.max(maxPercent, percent);
      return { ...service, effectivePrepayDiscountPercent: percent };
    });

    return {
      tenant,
      profile: profile ? {
        ...profile,
        latitude: profile.latitude?.toNumber() ?? null,
        longitude: profile.longitude?.toNumber() ?? null,
      } : null,
      discountBanner: { enabled: maxPercent > 0, maxPercent, eligibleMethods },
      settings: {
        holdMinutes: settings?.holdMinutes ?? 10,
        maxAdvanceDays: settings?.maxAdvanceDays ?? 30,
        minNoticeMinutes: settings?.minNoticeMinutes ?? 60,
        cancelDeadlineHours: settings?.cancelDeadlineHours ?? 4,
      },
      services: publicServices,
      professionals: professionals.map(({ professionalServices, ...professional }) => ({
        ...professional, serviceIds: professionalServices.map(({ serviceId }) => serviceId),
      })),
    };
  }

  async availableProfessionalIds(tenantId: string, serviceIds: string[]) {
    const rows = await this.prisma.client.professional.findMany({
      where: {
        tenantId,
        active: true,
        AND: [...new Set(serviceIds)].map((serviceId) => ({
          professionalServices: { some: { tenantId, serviceId, service: { tenantId, active: true } } },
        })),
      },
      select: { id: true },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    });
    return rows.map(({ id }) => id);
  }

  async bookingStatus(tenantId: string, appointmentId: string) {
    const row = await this.prisma.client.appointment.findUnique({
      where: { id: appointmentId, tenantId, source: AppointmentSource.web },
      select: { id: true, status: true, financialStatus: true, holdExpiresAt: true },
    });
    return row ? {
      appointmentId: row.id,
      status: row.status,
      financialStatus: row.financialStatus,
      holdExpiresAt: row.holdExpiresAt?.toISOString() ?? null,
    } : null;
  }
}
