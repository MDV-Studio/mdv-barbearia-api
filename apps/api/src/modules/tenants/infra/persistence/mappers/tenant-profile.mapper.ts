import type { TenantProfile as PrismaTenantProfile } from '@prisma/client';
import { TenantProfile } from '../../../domain/entities';

export class TenantProfileMapper {
  static toDomain(raw: PrismaTenantProfile): TenantProfile {
    return new TenantProfile({
      tenantId: raw.tenantId,
      description: raw.description,
      address: raw.address,
      city: raw.city,
      state: raw.state,
      postalCode: raw.postalCode,
      latitude: raw.latitude !== null ? Number(raw.latitude) : null,
      longitude: raw.longitude !== null ? Number(raw.longitude) : null,
      whatsappNumber: raw.whatsappNumber,
      instagramUrl: raw.instagramUrl,
      otherLinks: (raw.otherLinks as Record<string, unknown> | null) ?? null,
      openingHours: (raw.openingHours as Record<string, unknown> | null) ?? null,
      logoUrl: raw.logoUrl,
      coverUrl: raw.coverUrl,
      gallery: Array.isArray(raw.gallery) ? (raw.gallery as string[]) : null,
      updatedAt: raw.updatedAt,
    });
  }
}
