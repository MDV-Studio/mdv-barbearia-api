export const REPORTS_QUEUE_NAME = 'reports-dashboard-metrics';

export const REPORTS_JOB_NAME = {
  EXTRACT_ALL_TENANTS: 'extract-all-tenants',
  EXTRACT_SINGLE_TENANT: 'extract-single-tenant',
} as const;

export const REPORTS_SCHEDULER_ID = 'reports-extract-all-tenants-schedule';
