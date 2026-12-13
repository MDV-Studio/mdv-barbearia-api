export const MetricsSource = {
  CACHE: 'cache',
  LIVE: 'live',
} as const;

export type MetricsSource = (typeof MetricsSource)[keyof typeof MetricsSource];
