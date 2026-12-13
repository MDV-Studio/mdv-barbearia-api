export const AVAILABILITY_CACHE_INVALIDATOR = Symbol(
  'AVAILABILITY_CACHE_INVALIDATOR',
);

export interface AvailabilityCacheInvalidator {
  invalidateProfessional(
    tenantId: string,
    professionalId: string,
  ): Promise<void>;
}
