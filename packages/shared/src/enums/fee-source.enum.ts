export const FeeSource = {
  NONE: 'none',
  PROVIDER_ACTUAL: 'provider_actual',
  ESTIMATED_PROFILE: 'estimated_profile',
  MANUAL_OVERRIDE: 'manual_override',
} as const;

export type FeeSource = (typeof FeeSource)[keyof typeof FeeSource];
