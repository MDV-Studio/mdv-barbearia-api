export const PASSWORD_RESET_REPOSITORY = Symbol('PASSWORD_RESET_REPOSITORY');

export interface PasswordResetRepository {
  find(tenantId: string, tokenHash: string): Promise<{ userId: string; expiresAt: Date; usedAt: Date | null } | null>;
  issue(tenantId: string, userId: string, tokenHash: string, expiresAt: Date, now: Date): Promise<boolean>;
  use(tenantId: string, userId: string, tokenHash: string, now: Date): Promise<boolean>;
  replacePasswordAndRevokeRefresh(tenantId: string, userId: string, passwordHash: string, now: Date): Promise<void>;
}
