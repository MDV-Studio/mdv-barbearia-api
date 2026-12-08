import type { RefundStatus } from '../enums';

export interface RefundPaymentResult {
  providerRefundId: string;
  status: RefundStatus;
}
