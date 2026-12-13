import type { PasswordResetJob } from '../interfaces/password-reset-job.interface';

export const PASSWORD_RESET_QUEUE = Symbol('PASSWORD_RESET_QUEUE');

export interface PasswordResetQueue {
  enqueue(job: PasswordResetJob): Promise<void>;
}
