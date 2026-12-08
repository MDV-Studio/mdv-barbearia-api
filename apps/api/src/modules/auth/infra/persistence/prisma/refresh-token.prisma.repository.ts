import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../../shared/infra/prisma/prisma.service';
import type { RefreshToken } from '../../../domain/entities';
import type {
  CreateRefreshTokenInput,
  RefreshTokenRepository,
} from '../../../domain/repositories';
import { RefreshTokenMapper } from '../mappers/refresh-token.mapper';

@Injectable()
export class RefreshTokenPrismaRepository implements RefreshTokenRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: CreateRefreshTokenInput): Promise<RefreshToken> {
    const created = await this.prisma.client.refreshToken.create({
      data: {
        id: input.id,
        tenantId: input.tenantId,
        userId: input.userId,
        familyId: input.familyId,
        tokenHash: input.tokenHash,
        expiresAt: input.expiresAt,
        userAgent: input.userAgent ?? null,
        ipAddress: input.ipAddress ?? null,
      },
    });

    return RefreshTokenMapper.toDomain(created);
  }

  async findByTokenHash(tokenHash: string): Promise<RefreshToken | null> {
    const found = await this.prisma.client.refreshToken.findUnique({
      where: { tokenHash },
    });

    return found ? RefreshTokenMapper.toDomain(found) : null;
  }

  async revokeById(id: string, replacedById?: string): Promise<void> {
    await this.prisma.client.refreshToken.update({
      where: { id },
      data: {
        revokedAt: new Date(),
        replacedById: replacedById ?? null,
      },
    });
  }

  async revokeFamily(familyId: string): Promise<void> {
    await this.prisma.client.refreshToken.updateMany({
      where: {
        familyId,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });
  }
}
