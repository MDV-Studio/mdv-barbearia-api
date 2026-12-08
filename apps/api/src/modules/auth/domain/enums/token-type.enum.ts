export const TokenType = {
  STAFF_ACCESS: 'staff_access',
  CUSTOMER_OTP: 'customer_otp',
} as const;

export type TokenType = (typeof TokenType)[keyof typeof TokenType];
