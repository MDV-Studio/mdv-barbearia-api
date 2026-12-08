import type { PrepayDiscountMode } from '../../enums/prepay-discount-mode.enum.ts';
import type { ActivePromotion } from './active-promotion.interface.ts';

export interface PricingServiceItemInput {
  serviceId: string;
  serviceName: string;
  durationMin: number;
  priceGrossCents: number;
  prepayDiscountMode: PrepayDiscountMode;
  prepayDiscountPercent: number | null;
  activePromotion?: ActivePromotion | null;
  isExtra?: boolean;
}
