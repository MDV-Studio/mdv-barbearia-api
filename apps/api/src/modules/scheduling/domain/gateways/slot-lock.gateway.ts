export const SLOT_LOCK = Symbol('SLOT_LOCK');

export interface SlotLock {
  acquire(tenantId: string, professionalId: string, startsAt: string): Promise<(() => Promise<void>) | null>;
}
