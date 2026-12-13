import type { PrepayDiscountMode } from '@mdv-barbearia-api/shared';
import type { Service as PrismaServiceModel } from '@prisma/client';
import { ServiceItem } from '../../../domain/entities';

export class ServiceItemMapper {
  static toDomain(raw: PrismaServiceModel): ServiceItem {
    return new ServiceItem({
      id: raw.id,
      tenantId: raw.tenantId,
      name: raw.name,
      description: raw.description,
      category: raw.category,
      durationMin: raw.durationMin,
      priceCents: raw.priceCents,
      prepayDiscountMode: raw.prepayDiscountMode as PrepayDiscountMode,
      prepayDiscountPercent:
        raw.prepayDiscountPercent !== null
          ? Number(raw.prepayDiscountPercent)
          : null,
      active: raw.active,
      sortOrder: raw.sortOrder,
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt,
    });
  }
}
