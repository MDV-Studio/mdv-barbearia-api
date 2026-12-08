export const PosOperatingMode = {
  PDV: 'PDV',
  STANDALONE: 'STANDALONE',
} as const;

export type PosOperatingMode =
  (typeof PosOperatingMode)[keyof typeof PosOperatingMode];
