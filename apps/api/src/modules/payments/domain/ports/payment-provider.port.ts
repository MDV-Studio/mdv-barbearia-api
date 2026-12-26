export const PAYMENT_PROVIDER = Symbol('PAYMENT_PROVIDER');

export interface CreatePixChargeInput {
  readonly tenantId: string;
  readonly appointmentId: string;
  readonly amountCents: number;
  readonly description: string;
  readonly payerEmail: string;
  readonly payerName: string;
  readonly idempotencyKey: string;
  readonly expiresAt: Date;
}

export interface PixChargeResult {
  readonly provider: string;
  readonly providerPaymentId: string;
  readonly qrCode: string;
  readonly qrCodeBase64: string | null;
  readonly expiresAt: Date;
}

export interface CreateCardCheckoutInput {
  readonly tenantId: string;
  readonly appointmentId: string;
  readonly amountCents: number;
  readonly description: string;
  readonly payerEmail: string;
  readonly idempotencyKey: string;
  readonly returnUrl: string;
  readonly expiresAt: Date;
}

export interface CardCheckoutResult {
  readonly provider: string;
  readonly providerPaymentId: string;
  readonly checkoutUrl: string;
  readonly expiresAt: Date;
}

export interface PaymentProvider {
  readonly providerKey: string;
  readonly isSandbox: boolean;
  createPixCharge(input: CreatePixChargeInput): Promise<PixChargeResult>;
  createCardCheckout(
    input: CreateCardCheckoutInput,
  ): Promise<CardCheckoutResult>;
  refundCharge(providerPaymentId: string): Promise<void>;
}
