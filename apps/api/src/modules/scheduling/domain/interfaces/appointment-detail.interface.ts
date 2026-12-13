import type { AppointmentSummary } from './appointment-summary.interface';

export interface AppointmentDetail extends AppointmentSummary {
  customer: { id: string; name: string; phoneE164: string } | null;
  items: {
    id: string; serviceId: string; serviceName: string; durationMin: number;
    isExtra: boolean; priceGrossCents: number; priceNetCents: number; discountCents: number;
  }[];
  payments: {
    id: string; method: string; channel: string; status: string; reconciliationStatus: string;
    grossCents: number; paidAt: string | null; receiptUrl: string | null;
  }[];
  timeline: { action: string; occurredAt: string }[];
  remainingCents: number;
}
