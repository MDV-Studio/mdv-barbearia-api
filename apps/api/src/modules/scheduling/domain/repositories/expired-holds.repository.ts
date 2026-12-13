import type { ExpireHoldJob } from '../interfaces/expire-hold-job.interface';

export const EXPIRED_HOLDS_REPOSITORY = Symbol('EXPIRED_HOLDS_REPOSITORY');

export interface ExpiredHoldsRepository {
  tenantIds(after?: string): Promise<string[]>;
  findExpired(tenantId: string, now: Date): Promise<ExpireHoldJob[]>;
}
