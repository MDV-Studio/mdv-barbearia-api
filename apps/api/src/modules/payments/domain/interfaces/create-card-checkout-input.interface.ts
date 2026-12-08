export interface CreateCardCheckoutInput {
  tenantId: string;
  providerAccountId: string;
  amountCents: number;
  platformFeeCents: number;
  description: string;
  idempotencyKey: string;
  successUrl: string;
  cancelUrl: string;
  expiresAt: Date;
}
