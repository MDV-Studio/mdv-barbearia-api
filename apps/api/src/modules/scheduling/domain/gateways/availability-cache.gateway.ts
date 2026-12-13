import type { AvailabilityDay } from '../interfaces/availability-day.interface';

export const AVAILABILITY_CACHE = Symbol('AVAILABILITY_CACHE');

export interface AvailabilityCache {
  get(tenantId: string, professionalId: string, date: string, timezone: string):
    Promise<{ day: AvailabilityDay | null; revision: string | null }>;
  set(tenantId: string, professionalId: string, date: string, timezone: string, revision: string, day: AvailabilityDay): Promise<void>;
  invalidate(tenantId: string, professionalId: string, date: string): Promise<void>;
}
