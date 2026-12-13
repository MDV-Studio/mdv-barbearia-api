import type { UserRole } from '@mdv-barbearia-api/shared';
import type { UserInvite as PrismaUserInvite } from '@prisma/client';
import { UserInvite } from '../../../domain/entities';

export class UserInviteMapper {
  static toDomain(raw: PrismaUserInvite): UserInvite {
    return new UserInvite({
      id: raw.id,
      tenantId: raw.tenantId,
      email: raw.email,
      role: raw.role as UserRole,
      professionalId: raw.professionalId,
      canRegisterPayments: raw.canRegisterPayments,
      tokenHash: raw.tokenHash,
      invitedByUserId: raw.invitedByUserId,
      expiresAt: raw.expiresAt,
      acceptedAt: raw.acceptedAt,
      createdAt: raw.createdAt,
    });
  }
}
