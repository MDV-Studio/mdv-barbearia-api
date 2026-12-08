import type { PaymentMethod } from '../../enums/payment-method.enum.ts';

export interface TenantPricingSettings {
  defaultPrepayDiscountPercent: number;
  prepayDiscountMethods: readonly PaymentMethod[];
  prepayDiscountPixPercent?: number | null;
}
