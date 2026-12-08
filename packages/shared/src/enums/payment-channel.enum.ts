export const PaymentChannel = {
  ONLINE_PSP: 'online_psp',
  BALCAO_PSP_PIX: 'balcao_psp_pix',
  POS_INTEGRATED: 'pos_integrated',
  POS_MANUAL: 'pos_manual',
  MANUAL_DIRECT_PIX: 'manual_direct_pix',
  CASH_REGISTER: 'cash_register',
} as const;

export type PaymentChannel =
  (typeof PaymentChannel)[keyof typeof PaymentChannel];
