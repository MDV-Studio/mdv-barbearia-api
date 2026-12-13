import type { PaymentMethod } from '@mdv-barbearia-api/shared';

export interface MethodRevenueMetric {
  method: PaymentMethod;
  paymentsCount: number;
  grossRevenueCents: number;
  netProfitCents: number;
}
