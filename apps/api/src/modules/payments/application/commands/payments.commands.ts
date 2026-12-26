import { PaymentChannel, PaymentMethod } from '@mdv-barbearia-api/shared';
import { z } from 'zod';
import { BaseCommand } from '../../../../shared/application/commands';

export const recordManualPaymentCommandSchema = z
  .object({
    channel: z.enum([
      PaymentChannel.POS_MANUAL,
      PaymentChannel.MANUAL_DIRECT_PIX,
      PaymentChannel.CASH_REGISTER,
    ]),
    method: z.enum([
      PaymentMethod.DEBIT_CARD,
      PaymentMethod.CREDIT_CARD,
      PaymentMethod.PIX,
      PaymentMethod.CASH,
    ]),
    grossCents: z.number().int().min(1).max(100000000),
    installments: z.number().int().min(1).max(12).optional().default(1),
    posTerminalId: z.string().uuid().nullable().optional().default(null),
    externalAccountId: z.string().uuid().nullable().optional().default(null),
    cashTenderedCents: z.number().int().min(1).max(100000000).nullable().optional().default(null),
    nsuAuthCode: z.string().trim().max(80).nullable().optional().default(null),
    receiptUrl: z.string().trim().max(500).nullable().optional().default(null),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.channel === PaymentChannel.CASH_REGISTER && data.method !== PaymentMethod.CASH) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Pagamentos no caixa em espécie exigem method=cash.',
        path: ['method'],
      });
    }
    if (data.channel === PaymentChannel.MANUAL_DIRECT_PIX && data.method !== PaymentMethod.PIX) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Pix avulso exige method=pix.',
        path: ['method'],
      });
    }
    if (data.channel === PaymentChannel.POS_MANUAL && data.method === PaymentMethod.CASH) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Maquineta não aceita method=cash.',
        path: ['method'],
      });
    }
    if (data.channel === PaymentChannel.POS_MANUAL && !data.posTerminalId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Selecione a maquineta (posTerminalId).',
        path: ['posTerminalId'],
      });
    }
    if (data.channel === PaymentChannel.MANUAL_DIRECT_PIX && !data.externalAccountId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Selecione a conta externa (externalAccountId).',
        path: ['externalAccountId'],
      });
    }
    if (data.method !== PaymentMethod.CREDIT_CARD && data.installments > 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Parcelamento acima de 1x é permitido apenas no crédito.',
        path: ['installments'],
      });
    }
  });

export type RecordManualPaymentCommandProps = z.infer<
  typeof recordManualPaymentCommandSchema
>;

export class RecordManualPaymentCommand extends BaseCommand<RecordManualPaymentCommandProps> {
  constructor(rawInput: unknown) {
    super(recordManualPaymentCommandSchema, rawInput);
  }
}

export const approveReconciliationCommandSchema = z
  .object({
    notes: z.string().trim().max(500).nullable().optional().default(null),
  })
  .strict();

export type ApproveReconciliationCommandProps = z.infer<
  typeof approveReconciliationCommandSchema
>;

export class ApproveReconciliationCommand extends BaseCommand<ApproveReconciliationCommandProps> {
  constructor(rawInput: unknown) {
    super(approveReconciliationCommandSchema, rawInput ?? {});
  }
}

export const flagReconciliationCommandSchema = z
  .object({
    notes: z.string().trim().min(3).max(500),
  })
  .strict();

export type FlagReconciliationCommandProps = z.infer<
  typeof flagReconciliationCommandSchema
>;

export class FlagReconciliationCommand extends BaseCommand<FlagReconciliationCommandProps> {
  constructor(rawInput: unknown) {
    super(flagReconciliationCommandSchema, rawInput);
  }
}

export const refundPaymentCommandSchema = z
  .object({
    reason: z.string().trim().min(3).max(500),
  })
  .strict();

export type RefundPaymentCommandProps = z.infer<
  typeof refundPaymentCommandSchema
>;

export class RefundPaymentCommand extends BaseCommand<RefundPaymentCommandProps> {
  constructor(rawInput: unknown) {
    super(refundPaymentCommandSchema, rawInput);
  }
}

export const pspWebhookEventSchema = z
  .object({
    eventId: z.string().trim().min(1).max(160),
    type: z.enum(['payment.paid']),
    providerPaymentId: z.string().trim().min(1).max(160),
    actualFeeCents: z.number().int().min(0).optional().default(0),
    paidAt: z.string().datetime().optional(),
  })
  .strict();

export type PspWebhookEventPayload = z.infer<typeof pspWebhookEventSchema>;

export const importBankStatementCommandSchema = z
  .object({
    content: z.string().min(10).max(2_000_000),
    format: z.enum(['auto', 'csv', 'ofx']).optional().default('auto'),
  })
  .strict();

export type ImportBankStatementCommandProps = z.infer<
  typeof importBankStatementCommandSchema
>;

export class ImportBankStatementCommand extends BaseCommand<ImportBankStatementCommandProps> {
  constructor(rawInput: unknown) {
    super(importBankStatementCommandSchema, rawInput);
  }
}

export const batchApproveReconciliationCommandSchema = z
  .object({
    paymentIds: z.array(z.string().uuid()).min(1).max(100),
    notes: z
      .string()
      .trim()
      .max(500)
      .nullable()
      .optional()
      .default('Conciliado em lote via extrato bancário (Nubank/OFX/CSV).'),
  })
  .strict();

export type BatchApproveReconciliationCommandProps = z.infer<
  typeof batchApproveReconciliationCommandSchema
>;

export class BatchApproveReconciliationCommand extends BaseCommand<BatchApproveReconciliationCommandProps> {
  constructor(rawInput: unknown) {
    super(batchApproveReconciliationCommandSchema, rawInput);
  }
}
