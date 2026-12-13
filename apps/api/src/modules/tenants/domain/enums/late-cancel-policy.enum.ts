export const LateCancelPolicy = {
  RETAIN_FULL: 'retain_full',
  RETAIN_PARTIAL: 'retain_partial',
  REFUND: 'refund',
} as const;

export type LateCancelPolicy =
  (typeof LateCancelPolicy)[keyof typeof LateCancelPolicy];
