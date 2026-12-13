import type { PricingServiceItemInput, TenantPricingSettings } from '@mdv-barbearia-api/shared';
import type { AvailabilityDay } from '../interfaces/availability-day.interface';
import type { AvailabilitySettings } from '../interfaces/availability-settings.interface';

export const AVAILABILITY_REPOSITORY = Symbol('AVAILABILITY_REPOSITORY');

export interface AvailabilityRepository {
  settings(
    tenantId: string,
    professionalId: string,
    serviceIds: string[],
  ): Promise<(AvailabilitySettings & {
    items: PricingServiceItemInput[];
    pricing: TenantPricingSettings;
    holdMinutes: number;
  }) | null>;
  day(tenantId: string, professionalId: string, date: string, timezone: string, excludedAppointmentId?: string): Promise<AvailabilityDay>;
}
