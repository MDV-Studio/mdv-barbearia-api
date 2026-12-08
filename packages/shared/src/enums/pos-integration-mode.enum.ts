export const PosIntegrationMode = {
  MANUAL: 'manual',
  CLOUD_INTEGRATED: 'cloud_integrated',
} as const;

export type PosIntegrationMode =
  (typeof PosIntegrationMode)[keyof typeof PosIntegrationMode];
