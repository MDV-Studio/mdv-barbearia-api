import {
  AppointmentFinancialStatus,
  FeeSource,
  PaymentChannel,
  PaymentMethod,
  PaymentStatus,
  ReconciliationStatus,
} from '@mdv-barbearia-api/shared';
import { z } from 'zod';

export const paymentRecordDataSchema = z.object({
  id: z.string().uuid(),
  appointmentId: z.string().uuid(),
  method: z.nativeEnum(PaymentMethod),
  channel: z.nativeEnum(PaymentChannel),
  status: z.nativeEnum(PaymentStatus),
  reconciliationStatus: z.nativeEnum(ReconciliationStatus),
  installments: z.number().int().min(1).max(12),
  grossCents: z.number().int().min(0),
  pspFeeCents: z.number().int().min(0),
  feeSource: z.nativeEnum(FeeSource),
  platformFeeCents: z.number().int().min(0),
  netCents: z.number().int().min(0),
  cashTenderedCents: z.number().int().nullable(),
  cashChangeCents: z.number().int().nullable(),
  posTerminalId: z.string().uuid().nullable(),
  externalAccountId: z.string().uuid().nullable(),
  cashSessionId: z.string().uuid().nullable(),
  nsuAuthCode: z.string().nullable(),
  receiptUrl: z.string().nullable(),
  reconciliationNotes: z.string().nullable(),
  paidAt: z.string().datetime().nullable(),
  createdAt: z.string().datetime(),
});

export type PaymentRecordData = z.infer<typeof paymentRecordDataSchema>;

export const paymentMutationDataSchema = z.object({
  payment: paymentRecordDataSchema,
  financial: z.object({
    paidTotalCents: z.number().int().min(0),
    remainingCents: z.number().int().min(0),
    financialStatus: z.nativeEnum(AppointmentFinancialStatus),
  }),
});

export type PaymentMutationData = z.infer<typeof paymentMutationDataSchema>;

export const pendingReconciliationListDataSchema = z.object({
  items: z.array(
    z.object({
      payment: paymentRecordDataSchema,
      appointmentStartsAt: z.string().datetime(),
      customerName: z.string().nullable(),
      externalAccountLabel: z.string().nullable(),
    }),
  ),
  total: z.number().int().min(0),
});

export type PendingReconciliationListData = z.infer<
  typeof pendingReconciliationListDataSchema
>;

export const pspWebhookAckDataSchema = z.object({
  accepted: z.boolean(),
  duplicate: z.boolean(),
});

export type PspWebhookAckData = z.infer<typeof pspWebhookAckDataSchema>;

export const counterPixCreatedDataSchema = z.object({
  paymentId: z.string().uuid(),
  provider: z.string(),
  providerPaymentId: z.string(),
  amountCents: z.number().int().positive(),
  qrCode: z.string(),
  qrCodeBase64: z.string().nullable(),
  expiresAt: z.string().datetime(),
  isSandbox: z.boolean(),
});

export type CounterPixCreatedData = z.infer<typeof counterPixCreatedDataSchema>;

export const paymentLinkCreatedDataSchema = z.object({
  paymentId: z.string().uuid(),
  provider: z.string(),
  providerPaymentId: z.string(),
  amountCents: z.number().int().positive(),
  checkoutUrl: z.string(),
  expiresAt: z.string().datetime(),
  isSandbox: z.boolean(),
});

export type PaymentLinkCreatedData = z.infer<typeof paymentLinkCreatedDataSchema>;

export const bankStatementPreviewDataSchema = z.object({
  parsedTransactionsCount: z.number().int().min(0),
  pendingPaymentsCount: z.number().int().min(0),
  unmatchedPendingCount: z.number().int().min(0),
  matched: z.array(
    z.object({
      paymentId: z.string().uuid(),
      appointmentId: z.string().uuid(),
      customerName: z.string().nullable(),
      amountCents: z.number().int().positive(),
      confidence: z.enum(['high', 'medium']),
      transaction: z.object({
        transactionId: z.string(),
        dateIso: z.string().datetime(),
        amountCents: z.number().int().positive(),
        memo: z.string(),
      }),
    }),
  ),
});

export type BankStatementPreviewData = z.infer<
  typeof bankStatementPreviewDataSchema
>;

export const batchApproveReconciliationDataSchema = z.object({
  approvedCount: z.number().int().min(0),
  approvedPaymentIds: z.array(z.string().uuid()),
});

export type BatchApproveReconciliationData = z.infer<
  typeof batchApproveReconciliationDataSchema
>;
