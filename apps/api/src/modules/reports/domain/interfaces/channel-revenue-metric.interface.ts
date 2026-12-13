import type { PaymentChannel } from '@mdv-barbearia-api/shared';

export interface ChannelRevenueMetric {
  channel: PaymentChannel;
  paymentsCount: number;
  grossRevenueCents: number;
  feesCents: number;
  netProfitCents: number;
}
