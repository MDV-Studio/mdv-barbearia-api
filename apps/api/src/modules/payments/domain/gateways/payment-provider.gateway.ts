import type {
  CardCheckoutResult,
  CreateCardCheckoutInput,
  CreatePixChargeInput,
  NormalizedPaymentEvent,
  PixChargeResult,
  RefundPaymentInput,
  RefundPaymentResult,
} from '../interfaces';

export const PAYMENT_PROVIDER = Symbol('PAYMENT_PROVIDER');

export interface PaymentProvider {
  readonly providerKey: string;
  createPixCharge(input: CreatePixChargeInput): Promise<PixChargeResult>;
  createCardCheckout(input: CreateCardCheckoutInput): Promise<CardCheckoutResult>;
  cancelCharge(providerPaymentId: string): Promise<void>;
  refundPayment(input: RefundPaymentInput): Promise<RefundPaymentResult>;
  verifyWebhookSignature(headers: Record<string, string | undefined>, rawBody: Buffer): boolean;
  parseWebhookEvent(payload: unknown): NormalizedPaymentEvent;
}
