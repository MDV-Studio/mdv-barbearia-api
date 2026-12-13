import { z } from 'zod';
import { CommissionBase, LateCancelPolicy } from '../../../domain/enums';

export const tenantSettingsDataSchema = z.object({
  tenantId: z.string().uuid(),
  defaultPrepayDiscountPercent: z.number(),
  prepayDiscountMethods: z.array(z.string()),
  prepayDiscountPixPercent: z.number().nullable(),
  holdMinutes: z.number().int(),
  counterPixExpiresMinutes: z.number().int(),
  minNoticeMinutes: z.number().int(),
  maxAdvanceDays: z.number().int(),
  cancelDeadlineHours: z.number().int(),
  lateCancelPolicy: z.enum([
    LateCancelPolicy.RETAIN_FULL,
    LateCancelPolicy.RETAIN_PARTIAL,
    LateCancelPolicy.REFUND,
  ]),
  requirePaymentToComplete: z.boolean(),
  receptionManualDiscountLimitCents: z.number().int().nonnegative().nullable(),
  commissionBase: z.enum([
    CommissionBase.GROSS_AFTER_DISCOUNT,
    CommissionBase.NET_AFTER_FEES,
  ]),
  marginAlertPercent: z.number().nullable(),
  updatedAt: z.string().datetime(),
});

export type TenantSettingsData = z.infer<typeof tenantSettingsDataSchema>;
