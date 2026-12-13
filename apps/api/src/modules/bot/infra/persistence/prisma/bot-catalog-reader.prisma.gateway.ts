import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../../shared/infra/prisma/prisma.service';
import type { BotCatalogReaderGateway } from '../../../domain/gateways';
import type { BotTenantCatalogSnapshot } from '../../../domain/interfaces';

@Injectable()
export class BotCatalogReaderPrismaGateway implements BotCatalogReaderGateway {
  constructor(private readonly prisma: PrismaService) {}

  async loadTenantCatalog(
    tenantId: string,
  ): Promise<BotTenantCatalogSnapshot | null> {
    const [tenant, services, professionals] = await Promise.all([
      this.prisma.client.tenant.findUnique({
        where: {
          id: tenantId,
          OR: [
            { status: 'active' },
            { status: 'trial', OR: [{ trialEndsAt: null }, { trialEndsAt: { gt: new Date() } }] },
          ],
        },
        select: { name: true, slug: true, timezone: true },
      }),
      this.prisma.client.service.findMany({
        where: { tenantId, active: true },
        orderBy: { sortOrder: 'asc' },
        select: { id: true, name: true, durationMin: true },
      }),
      this.prisma.client.professional.findMany({
        where: { tenantId, active: true },
        orderBy: { sortOrder: 'asc' },
        include: { professionalServices: { where: { tenantId }, select: { serviceId: true } } },
      }),
    ]);

    if (!tenant) {
      return null;
    }

    return {
      tenantName: tenant.name,
      tenantSlug: tenant.slug,
      timezone: tenant.timezone,
      services,
      professionals: professionals.map((professional) => ({
        id: professional.id,
        name: professional.name,
        serviceIds: professional.professionalServices.map(({ serviceId }) => serviceId),
      })),
    };
  }
}
