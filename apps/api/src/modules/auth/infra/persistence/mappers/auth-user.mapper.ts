import type { UserRole } from '@mdv-barbearia-api/shared';
import type { User as PrismaUser } from '@prisma/client';
import { AuthUser } from '../../../domain/entities';

export class AuthUserMapper {
  static toDomain(raw: PrismaUser): AuthUser {
    return new AuthUser({
      id: raw.id,
      tenantId: raw.tenantId,
      email: raw.email,
      passwordHash: raw.passwordHash,
      role: raw.role as UserRole,
      professionalId: raw.professionalId,
      canRegisterPayments: raw.canRegisterPayments,
      active: raw.active,
    });
  }
}
