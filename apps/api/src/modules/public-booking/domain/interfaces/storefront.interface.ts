import type { PaymentMethod, PrepayDiscountMode } from '@mdv-barbearia-api/shared';
import type { PublicTenant } from './public-tenant.interface';

export interface Storefront {
  tenant: PublicTenant;
  profile: {
    description: string | null;
    address: string | null;
    city: string | null;
    state: string | null;
    postalCode: string | null;
    latitude: number | null;
    longitude: number | null;
    whatsappNumber: string | null;
    instagramUrl: string | null;
    openingHours: unknown;
    logoUrl: string | null;
    coverUrl: string | null;
    gallery: unknown;
  } | null;
  discountBanner: { enabled: boolean; maxPercent: number; eligibleMethods: PaymentMethod[] };
  settings: {
    holdMinutes: number;
    maxAdvanceDays: number;
    minNoticeMinutes: number;
    cancelDeadlineHours: number;
  };
  services: {
    id: string;
    name: string;
    description: string | null;
    category: string | null;
    durationMin: number;
    priceCents: number;
    prepayDiscountMode: PrepayDiscountMode;
    effectivePrepayDiscountPercent: number;
  }[];
  professionals: { id: string; name: string; bio: string | null; photoUrl: string | null; serviceIds: string[] }[];
}
