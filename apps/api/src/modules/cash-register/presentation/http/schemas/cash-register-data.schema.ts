import {
  CashMovementType,
  CashSessionStatus,
  PaymentChannel,
} from '@mdv-barbearia-api/shared';
import { z } from 'zod';

export const cashMovementDataSchema = z.object({
  id: z.string().uuid(),
  cashSessionId: z.string().uuid(),
  userId: z.string().uuid(),
  type: z.nativeEnum(CashMovementType),
  amountCents: z.number().int().min(0),
  reason: z.string(),
  paymentId: z.string().uuid().nullable(),
  createdAt: z.string().datetime(),
});

export type CashMovementData = z.infer<typeof cashMovementDataSchema>;

export const cashSessionSummaryDataSchema = z.object({
  openingFloatCents: z.number().int(),
  cashPaymentsCents: z.number().int(),
  suppliesCents: z.number().int(),
  withdrawalsCents: z.number().int(),
  cashRefundsCents: z.number().int(),
  expectedCashCents: z.number().int(),
  byChannel: z.array(
    z.object({
      channel: z.nativeEnum(PaymentChannel),
      totalGrossCents: z.number().int(),
      count: z.number().int().min(0),
    }),
  ),
  byTerminal: z.array(
    z.object({
      posTerminalId: z.string().uuid(),
      name: z.string(),
      totalGrossCents: z.number().int(),
      count: z.number().int().min(0),
    }),
  ),
  byExternalAccount: z.array(
    z.object({
      externalAccountId: z.string().uuid(),
      label: z.string(),
      totalGrossCents: z.number().int(),
      count: z.number().int().min(0),
      pendingReviewCount: z.number().int().min(0),
    }),
  ),
  pendingReviewCount: z.number().int().min(0),
  pendingReviewCents: z.number().int().min(0),
  onlinePrepaidAttendedCents: z.number().int().min(0),
});

export type CashSessionSummaryData = z.infer<
  typeof cashSessionSummaryDataSchema
>;

export const cashSessionDataSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  openedByUserId: z.string().uuid(),
  closedByUserId: z.string().uuid().nullable(),
  status: z.nativeEnum(CashSessionStatus),
  openedAt: z.string().datetime(),
  closedAt: z.string().datetime().nullable(),
  openingFloatCents: z.number().int(),
  expectedCashCents: z.number().int().nullable(),
  countedCashCents: z.number().int().nullable(),
  cashDifferenceCents: z.number().int().nullable(),
  summarySnapshot: cashSessionSummaryDataSchema.nullable(),
  notes: z.string().nullable(),
  movements: z.array(cashMovementDataSchema),
});

export type CashSessionData = z.infer<typeof cashSessionDataSchema>;

export const currentCashSessionDataSchema = z.object({
  session: cashSessionDataSchema.nullable(),
  summary: cashSessionSummaryDataSchema.nullable(),
});

export type CurrentCashSessionData = z.infer<
  typeof currentCashSessionDataSchema
>;

export const cashMovementCreatedDataSchema = z.object({
  movement: cashMovementDataSchema,
  summary: cashSessionSummaryDataSchema,
});

export type CashMovementCreatedData = z.infer<
  typeof cashMovementCreatedDataSchema
>;
