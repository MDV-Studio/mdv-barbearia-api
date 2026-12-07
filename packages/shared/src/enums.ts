export const UserRole = {
  OWNER: 'owner',
  PROFESSIONAL: 'professional',
  RECEPTION: 'reception',
} as const;
export type UserRole = (typeof UserRole)[keyof typeof UserRole];

export const AppointmentStatus = {
  HOLD: 'hold',
  CONFIRMED: 'confirmed',
  IN_PROGRESS: 'in_progress',
  COMPLETED: 'completed',
  NO_SHOW: 'no_show',
  CANCELLED: 'cancelled',
  EXPIRED: 'expired',
} as const;
export type AppointmentStatus = (typeof AppointmentStatus)[keyof typeof AppointmentStatus];

export const AppointmentFinancialStatus = {
  UNPAID: 'unpaid',
  PARTIALLY_PAID: 'partially_paid',
  PENDING_REVIEW: 'pending_review',
  PAID: 'paid',
  PARTIALLY_REFUNDED: 'partially_refunded',
  REFUNDED: 'refunded',
} as const;
export type AppointmentFinancialStatus =
  (typeof AppointmentFinancialStatus)[keyof typeof AppointmentFinancialStatus];

export const AppointmentSource = {
  WEB: 'web',
  WHATSAPP_BOT: 'whatsapp_bot',
  MANUAL: 'manual',
  WALK_IN: 'walk_in',
} as const;
export type AppointmentSource = (typeof AppointmentSource)[keyof typeof AppointmentSource];

export const PaymentMode = {
  PREPAID_FULL: 'prepaid_full',
  DEPOSIT: 'deposit',
  ON_SITE: 'on_site',
} as const;
export type PaymentMode = (typeof PaymentMode)[keyof typeof PaymentMode];

export const PaymentMethod = {
  PIX: 'pix',
  CREDIT_CARD: 'credit_card',
  DEBIT_CARD: 'debit_card',
  CASH: 'cash',
  OTHER: 'other',
} as const;
export type PaymentMethod = (typeof PaymentMethod)[keyof typeof PaymentMethod];

export const PaymentChannel = {
  ONLINE_PSP: 'online_psp',
  BALCAO_PSP_PIX: 'balcao_psp_pix',
  POS_INTEGRATED: 'pos_integrated',
  POS_MANUAL: 'pos_manual',
  MANUAL_DIRECT_PIX: 'manual_direct_pix',
  CASH_REGISTER: 'cash_register',
} as const;
export type PaymentChannel = (typeof PaymentChannel)[keyof typeof PaymentChannel];

export const PaymentStatus = {
  PENDING: 'pending',
  PAID: 'paid',
  FAILED: 'failed',
  EXPIRED: 'expired',
  REFUNDED: 'refunded',
  PARTIALLY_REFUNDED: 'partially_refunded',
} as const;
export type PaymentStatus = (typeof PaymentStatus)[keyof typeof PaymentStatus];

export const ReconciliationStatus = {
  AUTO_RECONCILED: 'auto_reconciled',
  PENDING_REVIEW: 'pending_review',
  RECONCILED: 'reconciled',
  DIVERGENT: 'divergent',
} as const;
export type ReconciliationStatus = (typeof ReconciliationStatus)[keyof typeof ReconciliationStatus];

export const FeeSource = {
  NONE: 'none',
  PROVIDER_ACTUAL: 'provider_actual',
  ESTIMATED_PROFILE: 'estimated_profile',
  MANUAL_OVERRIDE: 'manual_override',
} as const;
export type FeeSource = (typeof FeeSource)[keyof typeof FeeSource];

export const PrepayDiscountMode = {
  INHERIT: 'inherit',
  CUSTOM: 'custom',
  NONE: 'none',
} as const;
export type PrepayDiscountMode = (typeof PrepayDiscountMode)[keyof typeof PrepayDiscountMode];

export const PosIntegrationMode = {
  MANUAL: 'manual',
  CLOUD_INTEGRATED: 'cloud_integrated',
} as const;
export type PosIntegrationMode = (typeof PosIntegrationMode)[keyof typeof PosIntegrationMode];

export const CashSessionStatus = {
  OPEN: 'open',
  CLOSED: 'closed',
} as const;
export type CashSessionStatus = (typeof CashSessionStatus)[keyof typeof CashSessionStatus];

export const CashMovementType = {
  SUPPLY: 'supply',
  WITHDRAWAL: 'withdrawal',
  CASH_OUT_REFUND: 'cash_out_refund',
} as const;
export type CashMovementType = (typeof CashMovementType)[keyof typeof CashMovementType];
