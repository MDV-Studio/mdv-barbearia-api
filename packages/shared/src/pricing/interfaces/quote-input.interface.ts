import type { PaymentChannel } from '../../enums/payment-channel.enum.ts';
import type { PaymentMethod } from '../../enums/payment-method.enum.ts';
import type { PaymentMode } from '../../enums/payment-mode.enum.ts';
import type { PricingServiceItemInput } from './pricing-service-item-input.interface.ts';
import type { TenantPricingSettings } from './tenant-pricing-settings.interface.ts';

export interface QuoteInput {
  items: readonly PricingServiceItemInput[];
  paymentMode: PaymentMode;
  paymentChannel: PaymentChannel;
  paymentMethod: PaymentMethod;
  settings: TenantPricingSettings;
}
