export interface CreatePixChargeInput {
  tenantId: string;
  providerAccountId: string;
  amountCents: number;
  platformFeeCents: number;
  description: string;
  idempotencyKey: string;
  expiresAt: Date;
}
