import type { UserRole } from '@mdv-barbearia-api/shared';
import type { UserInvite } from '../entities';

export const USER_INVITE_REPOSITORY = Symbol('USER_INVITE_REPOSITORY');

export interface CreateUserInviteInput {
  id: string;
  tenantId: string;
  email: string;
  role: UserRole;
  professionalId: string | null;
  canRegisterPayments: boolean;
  tokenHash: string;
  invitedByUserId: string;
  expiresAt: Date;
}

export interface UserInviteRepository {
  create(input: CreateUserInviteInput): Promise<UserInvite>;
  findByTokenHash(tokenHash: string): Promise<UserInvite | null>;
  markAsAccepted(id: string): Promise<void>;
}
