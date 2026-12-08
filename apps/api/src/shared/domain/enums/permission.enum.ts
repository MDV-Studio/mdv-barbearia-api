export const Permission = {
  TENANT_MANAGE: 'tenant:manage',
  CATALOG_MANAGE: 'catalog:manage',
  STAFF_MANAGE: 'staff:manage',
  APPOINTMENT_READ_ALL: 'appointment:read_all',
  APPOINTMENT_READ_OWN: 'appointment:read_own',
  APPOINTMENT_WRITE_ALL: 'appointment:write_all',
  APPOINTMENT_WRITE_OWN: 'appointment:write_own',
  PAYMENT_REGISTER: 'payment:register',
  PAYMENT_RECONCILE: 'payment:reconcile',
  PAYMENT_REFUND: 'payment:refund',
  MANUAL_DISCOUNT_APPLY: 'manual_discount:apply',
  POS_MANAGE: 'pos:manage',
  EXTERNAL_ACCOUNT_MANAGE: 'external_account:manage',
  CASH_SESSION_OPERATE: 'cash_session:operate',
  REPORT_READ_ALL: 'report:read_all',
  REPORT_READ_OWN_COMMISSIONS: 'report:read_own_commissions',
} as const;

export type Permission = (typeof Permission)[keyof typeof Permission];
