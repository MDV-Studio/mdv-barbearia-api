import type { RefreshToken as PrismaRefreshToken } from '@prisma/client';
import { RefreshToken } from '../../../domain/entities';

export class RefreshTokenMapper {
  static toDomain(raw: PrismaRefreshToken): RefreshToken {
    return new RefreshToken({
      id: raw.id,
      tenantId: raw.tenantId,
      userId: raw.userId,
      familyId: raw.familyId,
      tokenHash: raw.tokenHash,
      expiresAt: raw.expiresAt,
      revokedAt: raw.revokedAt,
      replacedById: raw.replacedById,
      userAgent: raw.userAgent,
      ipAddress: raw.ipAddress,
      createdAt: raw.createdAt,
    });
  }
}
