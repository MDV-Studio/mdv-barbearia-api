export const CashSessionStatus = {
  OPEN: 'open',
  CLOSED: 'closed',
} as const;

export type CashSessionStatus =
  (typeof CashSessionStatus)[keyof typeof CashSessionStatus];
