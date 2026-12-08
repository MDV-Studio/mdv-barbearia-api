import type { PosIntentStatus } from '../enums';

export interface PosIntentResult {
  providerIntentId: string;
  status: PosIntentStatus;
  expiresAt: Date;
}
