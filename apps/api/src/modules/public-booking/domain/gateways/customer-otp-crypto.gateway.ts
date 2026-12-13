import type { CustomerOtpIdentity } from '../interfaces/customer-otp-identity.interface';

export const CUSTOMER_OTP_CRYPTO = Symbol('CUSTOMER_OTP_CRYPTO');

export interface CustomerOtpCrypto {
  generateCode(): string;
  hash(tenantId: string, phoneE164: string, id: string, code: string): string;
  matches(expected: string, actual: string): boolean;
  sign(identity: CustomerOtpIdentity): { accessToken: string; expiresInSeconds: number };
  verify(authorization?: string): CustomerOtpIdentity | null;
}
