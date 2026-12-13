import { Injectable } from '@nestjs/common';
import type { UserRole as PrismaUserRole } from '@prisma/client';
import { PrismaService } from '../../../../../shared/infra/prisma/prisma.service';
import type { UserInvite } from '../../../domain/entities';
import type {
  CreateUserInviteInput,
  UserInviteRepository,
} from '../../../domain/repositories';
import { UserInviteMapper } from '../mappers/user-invite.mapper';

@Injectable()
export class UserInvitePrismaRepository implements UserInviteRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: CreateUserInviteInput): Promise<UserInvite> {
    const created = await this.prisma.client.userInvite.create({
      data: {
        id: input.id,
        tenantId: input.tenantId,
        email: input.email,
        role: input.role as PrismaUserRole,
        professionalId: input.professionalId,
        canRegisterPayments: input.canRegisterPayments,
        tokenHash: input.tokenHash,
        invitedByUserId: input.invitedByUserId,
        expiresAt: input.expiresAt,
      },
    });

    return UserInviteMapper.toDomain(created);
  }

  async findByTokenHash(tokenHash: string): Promise<UserInvite | null> {
    const found = await this.prisma.client.userInvite.findUnique({
      where: { tokenHash },
    });

    return found ? UserInviteMapper.toDomain(found) : null;
  }

  async markAsAccepted(id: string): Promise<void> {
    await this.prisma.client.userInvite.update({
      where: { id },
      data: {
        acceptedAt: new Date(),
      },
    });
  }
}
