import type {
  AppointmentFinancialStatus,
  AppointmentStatus,
  FeeSource,
  PaymentChannel,
  PaymentMethod,
  PaymentStatus,
  ReconciliationStatus,
} from '@mdv-barbearia-api/shared';

export interface PaymentRecord {
  readonly id: string;
  readonly tenantId: string;
  readonly appointmentId: string;
  readonly method: PaymentMethod;
  readonly channel: PaymentChannel;
  readonly status: PaymentStatus;
  readonly reconciliationStatus: ReconciliationStatus;
  readonly installments: number;
  readonly grossCents: number;
  readonly pspFeeCents: number;
  readonly feeSource: FeeSource;
  readonly platformFeeCents: number;
  readonly netCents: number;
  readonly cashTenderedCents: number | null;
  readonly cashChangeCents: number | null;
  readonly posTerminalId: string | null;
  readonly externalAccountId: string | null;
  readonly cashSessionId: string | null;
  readonly recordedByUserId: string | null;
  readonly reconciledByUserId: string | null;
  readonly reconciledAt: Date | null;
  readonly reconciliationNotes: string | null;
  readonly nsuAuthCode: string | null;
  readonly receiptUrl: string | null;
  readonly provider: string | null;
  readonly providerPaymentId: string | null;
  readonly idempotencyKey: string;
  readonly paidAt: Date | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface PendingReconciliationItem {
  readonly payment: PaymentRecord;
  readonly appointmentStartsAt: Date;
  readonly customerName: string | null;
  readonly externalAccountLabel: string | null;
}

export interface AppointmentPaymentContext {
  readonly id: string;
  readonly tenantId: string;
  readonly professionalId: string;
  readonly status: AppointmentStatus;
  readonly financialStatus: AppointmentFinancialStatus;
  readonly totalNetCents: number;
  readonly paidTotalCents: number;
  readonly payments: readonly PaymentRecord[];
}
