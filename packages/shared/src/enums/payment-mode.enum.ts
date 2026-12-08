export const PaymentMode = {
  PREPAID_FULL: 'prepaid_full',
  DEPOSIT: 'deposit',
  ON_SITE: 'on_site',
} as const;

export type PaymentMode = (typeof PaymentMode)[keyof typeof PaymentMode];
