import type { QuotedItem } from './quoted-item.interface.ts';

export interface QuoteResult {
  items: QuotedItem[];
  totalGrossCents: number;
  totalPromoSavingsCents: number;
  totalDiscountCents: number;
  totalNetCents: number;
}
