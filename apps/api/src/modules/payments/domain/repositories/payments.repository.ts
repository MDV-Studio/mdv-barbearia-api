import type {
  AppointmentFinancialStatus,
  AppointmentStatus,
  FeeSource,
  PaymentChannel,
  PaymentMethod,
  PaymentStatus,
  ReconciliationStatus,
} from '@mdv-barbearia-api/shared';
import type {
  AppointmentPaymentContext,
  PaymentRecord,
  PendingReconciliationItem,
} from '../entities';

export const PAYMENTS_REPOSITORY = Symbol('PAYMENTS_REPOSITORY');

export interface CreatePaymentRecordInput {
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
  readonly nsuAuthCode: string | null;
  readonly receiptUrl: string | null;
  readonly provider: string | null;
  readonly providerPaymentId: string | null;
  readonly idempotencyKey: string;
  readonly paidAt: Date | null;
}

export interface PaymentsRepository {
  findAppointmentContext(
    tenantId: string,
    appointmentId: string,
  ): Promise<AppointmentPaymentContext | null>;
  findById(tenantId: string, paymentId: string): Promise<PaymentRecord | null>;
  findByIdempotencyKey(
    tenantId: string,
    idempotencyKey: string,
  ): Promise<PaymentRecord | null>;
  findByProviderPaymentId(
    provider: string,
    providerPaymentId: string,
  ): Promise<PaymentRecord | null>;
  listPendingReconciliation(
    tenantId: string,
  ): Promise<PendingReconciliationItem[]>;
  createPayment(input: CreatePaymentRecordInput): Promise<PaymentRecord>;
  updatePaymentReconciliation(
    tenantId: string,
    paymentId: string,
    input: {
      reconciliationStatus: ReconciliationStatus;
      reconciledByUserId: string;
      reconciledAt: Date;
      reconciliationNotes: string | null;
    },
  ): Promise<PaymentRecord>;
  updateReconciliationNotes(
    tenantId: string,
    paymentId: string,
    notes: string,
  ): Promise<PaymentRecord>;
  markPaymentRefunded(
    tenantId: string,
    paymentId: string,
    notes: string | null,
  ): Promise<PaymentRecord>;
  markPaymentPaidFromWebhook(
    tenantId: string,
    paymentId: string,
    input: {
      pspFeeCents: number;
      feeSource: FeeSource;
      netCents: number;
      paidAt: Date;
    },
  ): Promise<PaymentRecord>;
  updateAppointmentFinancialState(
    tenantId: string,
    appointmentId: string,
    input: {
      paidTotalCents: number;
      financialStatus: AppointmentFinancialStatus;
      status?: AppointmentStatus;
    },
  ): Promise<void>;
  recordWebhookEventIfNew(
    provider: string,
    eventId: string,
    payload: unknown,
  ): Promise<boolean>;
  markWebhookEventProcessed(provider: string, eventId: string): Promise<void>;
}
