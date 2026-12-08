export const ReconciliationStatus = {
  AUTO_RECONCILED: 'auto_reconciled',
  PENDING_REVIEW: 'pending_review',
  RECONCILED: 'reconciled',
  DIVERGENT: 'divergent',
} as const;

export type ReconciliationStatus =
  (typeof ReconciliationStatus)[keyof typeof ReconciliationStatus];
