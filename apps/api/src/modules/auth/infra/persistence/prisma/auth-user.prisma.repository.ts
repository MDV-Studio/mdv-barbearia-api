import { Injectable } from '@nestjs/common';
import { UserRole as PrismaUserRole } from '@prisma/client';
import { PrismaService } from '../../../../../shared/infra/prisma/prisma.service';
import type { AuthUser } from '../../../domain/entities';
import type {
  AuthUserRepository,
  CreateTenantWithOwnerInput,
} from '../../../domain/repositories';
import { AuthUserMapper } from '../mappers/auth-user.mapper';

@Injectable()
export class AuthUserPrismaRepository implements AuthUserRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findTenantIdBySlug(slug: string): Promise<string | null> {
    const tenant = await this.prisma.client.tenant.findUnique({
      where: { slug },
      select: { id: true },
    });

    return tenant?.id ?? null;
  }

  async findByEmail(tenantId: string, email: string): Promise<AuthUser | null> {
    const user = await this.prisma.client.user.findUnique({
      where: {
        tenantId_email: {
          tenantId,
          email,
        },
      },
    });

    return user ? AuthUserMapper.toDomain(user) : null;
  }

  async findById(tenantId: string, userId: string): Promise<AuthUser | null> {
    const user = await this.prisma.client.user.findFirst({
      where: {
        id: userId,
        tenantId,
      },
    });

    return user ? AuthUserMapper.toDomain(user) : null;
  }

  async createTenantWithOwner(
    input: CreateTenantWithOwnerInput,
  ): Promise<AuthUser> {
    const db = this.prisma.client;

    await db.tenant.create({
      data: {
        id: input.tenantId,
        name: input.tenantName,
        slug: input.slug,
        timezone: input.timezone,
        profile: { create: {} },
        settings: { create: {} },
      },
    });

    const owner = await db.user.create({
      data: {
        tenantId: input.tenantId,
        email: input.ownerEmail,
        passwordHash: input.passwordHash,
        role: PrismaUserRole.owner,
        canRegisterPayments: true,
        active: true,
      },
    });

    return AuthUserMapper.toDomain(owner);
  }
}
