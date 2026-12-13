import type { AlertSeverity } from '../enums';

export interface AlertEvent {
  severity: AlertSeverity;
  title: string;
  message: string;
  fingerprint: string;
  context?: string;
  correlationId?: string;
  tenantId?: string;
  userId?: string;
  method?: string;
  path?: string;
  statusCode?: number;
  errorCode?: string;
  stack?: string;
  metadata?: Record<string, unknown>;
}
