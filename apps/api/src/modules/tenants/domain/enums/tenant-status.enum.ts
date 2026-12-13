export const TenantStatus = {
  TRIAL: 'trial',
  ACTIVE: 'active',
  SUSPENDED: 'suspended',
} as const;

export type TenantStatus = (typeof TenantStatus)[keyof typeof TenantStatus];
