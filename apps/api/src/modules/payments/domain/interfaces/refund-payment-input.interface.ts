export interface RefundPaymentInput {
  providerPaymentId: string;
  amountCents: number;
  reason: string;
  idempotencyKey: string;
}
