export const CashMovementType = {
  SUPPLY: 'supply',
  WITHDRAWAL: 'withdrawal',
  CASH_OUT_REFUND: 'cash_out_refund',
} as const;

export type CashMovementType =
  (typeof CashMovementType)[keyof typeof CashMovementType];
