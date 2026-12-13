export const CUSTOMER_OTP_REPOSITORY = Symbol('CUSTOMER_OTP_REPOSITORY');

export interface CustomerOtpRepository {
  lock(tenantId: string, phoneE164: string): Promise<void>;
  findCustomerId(tenantId: string, phoneE164: string): Promise<string | null>;
  replace(tenantId: string, phoneE164: string, id: string, hash: string, expiresAt: Date): Promise<void>;
  findActive(tenantId: string, phoneE164: string, now: Date):
    Promise<{ id: string; codeHash: string; attempts: number; maxAttempts: number } | null>;
  recordAttempt(tenantId: string, id: string, consumedAt?: Date): Promise<void>;
}
