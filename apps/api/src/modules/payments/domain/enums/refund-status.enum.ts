export const RefundStatus = {
  PENDING: 'pending',
  COMPLETED: 'completed',
} as const;

export type RefundStatus = (typeof RefundStatus)[keyof typeof RefundStatus];
