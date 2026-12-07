import type { PaymentMethod } from '@barber-saas/shared';

export interface CreatePixChargeInput {
  tenantId: string;
  providerAccountId: string;
  amountCents: number;
  platformFeeCents: number;
  description: string;
  idempotencyKey: string;
  expiresAt: Date;
}

export interface PixChargeResult {
  providerPaymentId: string;
  qrCodePayload: string;
  qrCodeImageBase64?: string;
  expiresAt: Date;
}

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

export interface CardCheckoutResult {
  providerPaymentId: string;
  checkoutUrl: string;
  expiresAt: Date;
}

export interface RefundPaymentInput {
  providerPaymentId: string;
  amountCents: number;
  reason: string;
  idempotencyKey: string;
}

export interface RefundPaymentResult {
  providerRefundId: string;
  status: 'pending' | 'completed';
}

export interface NormalizedPaymentEvent {
  eventId: string;
  providerPaymentId: string;
  type: 'payment.paid' | 'payment.failed' | 'payment.expired' | 'payment.refunded';
  method?: PaymentMethod;
  grossCents?: number;
  pspFeeCents?: number;
  occurredAt: Date;
}

/**
 * Interface de desacoplamento para PSPs (Asaas, Mercado Pago, Pagar.me).
 * Usada tanto no checkout online (online_psp) quanto no QR Pix de balcão (balcao_psp_pix).
 */
export interface PaymentProvider {
  readonly providerKey: string;
  createPixCharge(input: CreatePixChargeInput): Promise<PixChargeResult>;
  createCardCheckout(input: CreateCardCheckoutInput): Promise<CardCheckoutResult>;
  cancelCharge(providerPaymentId: string): Promise<void>;
  refundPayment(input: RefundPaymentInput): Promise<RefundPaymentResult>;
  verifyWebhookSignature(headers: Record<string, string | undefined>, rawBody: Buffer): boolean;
  parseWebhookEvent(payload: unknown): NormalizedPaymentEvent;
}
