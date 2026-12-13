export const ReportPeriod = {
  DAY: 'day',
  MONTH: 'month',
  SEMESTER: 'semester',
  YEAR: 'year',
} as const;

export type ReportPeriod = (typeof ReportPeriod)[keyof typeof ReportPeriod];
