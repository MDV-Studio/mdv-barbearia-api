export const CUSTOMER_OTP_RATE_LIMIT = Symbol('CUSTOMER_OTP_RATE_LIMIT');

export interface CustomerOtpRateLimit {
  allowRequest(tenantId: string, phoneE164: string, ip: string): Promise<boolean>;
}
