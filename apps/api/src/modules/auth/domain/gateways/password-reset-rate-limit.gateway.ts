export const PASSWORD_RESET_RATE_LIMIT = Symbol('PASSWORD_RESET_RATE_LIMIT');

export interface PasswordResetRateLimit {
  allows(tenantSlug: string, email: string, ip: string): Promise<boolean>;
}
