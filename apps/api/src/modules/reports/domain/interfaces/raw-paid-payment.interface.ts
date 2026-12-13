import type {
  PaymentChannel,
  PaymentMethod,
  ReconciliationStatus,
} from '@mdv-barbearia-api/shared';

export interface RawPaidPayment {
  id: string;
  appointmentId: string;
  channel: PaymentChannel;
  method: PaymentMethod;
  reconciliationStatus: ReconciliationStatus;
  grossCents: number;
  pspFeeCents: number;
  platformFeeCents: number;
  netCents: number;
  paidAt: Date;
}
