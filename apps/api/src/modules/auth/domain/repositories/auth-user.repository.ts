import type { UserRole } from '@mdv-barbearia-api/shared';
import type { AuthUser } from '../entities';

export const AUTH_USER_REPOSITORY = Symbol('AUTH_USER_REPOSITORY');

export interface CreateTenantWithOwnerInput {
  tenantId: string;
  tenantName: string;
  slug: string;
  timezone: string;
  ownerEmail: string;
  passwordHash: string;
}

export interface CreateInvitedUserInput {
  tenantId: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  professionalId: string | null;
  canRegisterPayments: boolean;
}

export interface AuthUserRepository {
  findTenantIdBySlug(slug: string): Promise<string | null>;
  findByEmail(tenantId: string, email: string, forUpdate?: boolean): Promise<AuthUser | null>;
  findById(tenantId: string, userId: string, forUpdate?: boolean): Promise<AuthUser | null>;
  createTenantWithOwner(input: CreateTenantWithOwnerInput): Promise<AuthUser>;
  createInvitedUser(input: CreateInvitedUserInput): Promise<AuthUser>;
}
