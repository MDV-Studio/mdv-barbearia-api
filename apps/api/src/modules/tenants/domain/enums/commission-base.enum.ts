export const CommissionBase = {
  GROSS_AFTER_DISCOUNT: 'gross_after_discount',
  NET_AFTER_FEES: 'net_after_fees',
} as const;

export type CommissionBase =
  (typeof CommissionBase)[keyof typeof CommissionBase];
