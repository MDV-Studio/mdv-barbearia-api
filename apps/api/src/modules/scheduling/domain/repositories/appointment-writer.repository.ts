import type { AppointmentFinancialStatus, AppointmentStatus, QuotedItem } from '@mdv-barbearia-api/shared';
import type { AppointmentPolicy } from '../interfaces/appointment-policy.interface';
import type { AppointmentWriteState } from '../interfaces/appointment-write-state.interface';

export const APPOINTMENT_WRITER = Symbol('APPOINTMENT_WRITER');

export interface AppointmentWriter {
  lock(tenantId: string, id: string, professionalId?: string, customerId?: string): Promise<AppointmentWriteState | null>;
  policy(tenantId: string): Promise<AppointmentPolicy | null>;
  status(tenantId: string, id: string, status: AppointmentStatus, cancelReason?: string): Promise<void>;
  reschedule(tenantId: string, id: string, startsAt: Date, endsAt: Date): Promise<void>;
  addItem(tenantId: string, id: string, item: QuotedItem): Promise<void>;
  updateTotals(tenantId: string, id: string, totals: {
    totalGrossCents: number;
    totalNetCents: number;
    financialStatus: AppointmentFinancialStatus;
    manualDiscountCents?: number;
    manualDiscountReason?: string;
  }): Promise<void>;
}
