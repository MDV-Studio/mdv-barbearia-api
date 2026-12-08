export const PaymentWebhookEventType = {
  PAYMENT_PAID: 'payment.paid',
  PAYMENT_FAILED: 'payment.failed',
  PAYMENT_EXPIRED: 'payment.expired',
  PAYMENT_REFUNDED: 'payment.refunded',
} as const;

export type PaymentWebhookEventType =
  (typeof PaymentWebhookEventType)[keyof typeof PaymentWebhookEventType];
