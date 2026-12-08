import type { PaymentMethod } from '@mdv-barbearia-api/shared';
import type { PaymentWebhookEventType } from '../enums';

export interface NormalizedPaymentEvent {
  eventId: string;
  providerPaymentId: string;
  type: PaymentWebhookEventType;
  method?: PaymentMethod;
  grossCents?: number;
  pspFeeCents?: number;
  occurredAt: Date;
}
