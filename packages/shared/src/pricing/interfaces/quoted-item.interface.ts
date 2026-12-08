import type { DiscountSkippedReason } from '../../enums/discount-skipped-reason.enum.ts';

export interface QuotedItem {
  serviceId: string;
  serviceName: string;
  durationMin: number;
  isExtra: boolean;
  priceGrossCents: number;
  promotionId: string | null;
  priceAfterPromoCents: number;
  discountPercent: number;
  discountCents: number;
  priceNetCents: number;
  discountSkippedReason: DiscountSkippedReason | null;
}
