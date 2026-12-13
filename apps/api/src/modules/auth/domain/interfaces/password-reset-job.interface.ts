export interface PasswordResetJob {
  tenantSlug: string;
  email: string;
  token: string;
  expiresAt: string;
}
