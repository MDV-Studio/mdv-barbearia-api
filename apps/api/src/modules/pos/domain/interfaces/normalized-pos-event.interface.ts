import type { PosWebhookEventStatus } from '../enums';

export interface NormalizedPosEvent {
  eventId: string;
  providerIntentId: string;
  providerPaymentId?: string;
  status: PosWebhookEventStatus;
  grossCents?: number;
  pspFeeCents?: number;
  nsuAuthCode?: string;
  occurredAt: Date;
}
