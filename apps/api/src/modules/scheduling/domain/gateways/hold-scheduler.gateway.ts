import type { ExpireHoldJob } from '../interfaces/expire-hold-job.interface';

export const HOLD_SCHEDULER = Symbol('HOLD_SCHEDULER');

export interface HoldScheduler {
  schedule(job: ExpireHoldJob, expiresAt: Date): Promise<void>;
}
