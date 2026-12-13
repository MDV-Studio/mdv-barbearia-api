export const PASSWORD_RESET_MAILER = Symbol('PASSWORD_RESET_MAILER');

export interface PasswordResetMailer {
  isConfigured(): boolean;
  send(email: string, tenantSlug: string, token: string): Promise<void>;
}
