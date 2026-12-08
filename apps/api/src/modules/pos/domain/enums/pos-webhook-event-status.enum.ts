export const PosWebhookEventStatus = {
  APPROVED: 'approved',
  DECLINED: 'declined',
  CANCELLED: 'cancelled',
  TIMED_OUT: 'timed_out',
} as const;

export type PosWebhookEventStatus =
  (typeof PosWebhookEventStatus)[keyof typeof PosWebhookEventStatus];
