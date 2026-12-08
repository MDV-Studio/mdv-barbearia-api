export interface CardCheckoutResult {
  providerPaymentId: string;
  checkoutUrl: string;
  expiresAt: Date;
}
