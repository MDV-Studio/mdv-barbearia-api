import type { PublicBookingStatus } from '../interfaces/public-booking-status.interface';
import type { PublicTenant } from '../interfaces/public-tenant.interface';
import type { Storefront } from '../interfaces/storefront.interface';

export const PUBLIC_BOOKING_REPOSITORY = Symbol('PUBLIC_BOOKING_REPOSITORY');

export interface PublicBookingRepository {
  findTenant(slug: string): Promise<PublicTenant | null>;
  listActiveSlugs(): Promise<string[]>;
  storefront(tenant: PublicTenant): Promise<Storefront>;
  availableProfessionalIds(tenantId: string, serviceIds: string[]): Promise<string[]>;
  bookingStatus(tenantId: string, appointmentId: string): Promise<PublicBookingStatus | null>;
}
