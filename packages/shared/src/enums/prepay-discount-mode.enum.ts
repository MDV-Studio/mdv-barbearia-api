export const PrepayDiscountMode = {
  INHERIT: 'inherit',
  CUSTOM: 'custom',
  NONE: 'none',
} as const;

export type PrepayDiscountMode =
  (typeof PrepayDiscountMode)[keyof typeof PrepayDiscountMode];
