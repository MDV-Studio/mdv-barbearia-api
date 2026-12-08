import { PaymentMethod } from '../enums/payment-method.enum.ts';
import { PrepayDiscountMode } from '../enums/prepay-discount-mode.enum.ts';
import type { PricingServiceItemInput } from './interfaces/pricing-service-item-input.interface.ts';
import type { TenantPricingSettings } from './interfaces/tenant-pricing-settings.interface.ts';

/**
 * Resolve o percentual efetivo de desconto antecipado de um serviço (D3 / RN06).
 */
export function resolveDiscountPercent(
  item: PricingServiceItemInput,
  method: PaymentMethod,
  settings: TenantPricingSettings,
): number {
  if (item.prepayDiscountMode === PrepayDiscountMode.NONE) {
    return 0;
  }
  if (item.prepayDiscountMode === PrepayDiscountMode.CUSTOM) {
    return Math.max(0, item.prepayDiscountPercent ?? 0);
  }
  if (
    method === PaymentMethod.PIX &&
    settings.prepayDiscountPixPercent !== undefined &&
    settings.prepayDiscountPixPercent !== null
  ) {
    return Math.max(0, settings.prepayDiscountPixPercent);
  }
  return Math.max(0, settings.defaultPrepayDiscountPercent);
}
