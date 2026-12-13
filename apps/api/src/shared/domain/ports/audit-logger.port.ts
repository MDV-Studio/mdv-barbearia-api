import type { AuditLogEntry } from '../interfaces';

export const AUDIT_LOGGER = Symbol('AUDIT_LOGGER');

export interface AuditLogger {
  record(entry: AuditLogEntry): Promise<void>;
}
