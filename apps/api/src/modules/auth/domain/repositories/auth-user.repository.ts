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

export interface AuthUserRepository {
  findTenantIdBySlug(slug: string): Promise<string | null>;
  findByEmail(tenantId: string, email: string): Promise<AuthUser | null>;
  findById(tenantId: string, userId: string): Promise<AuthUser | null>;
  createTenantWithOwner(input: CreateTenantWithOwnerInput): Promise<AuthUser>;
}
