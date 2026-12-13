import { PaymentMethod } from '@mdv-barbearia-api/shared';
import { z } from 'zod';
import { BaseCommand } from '../../../../shared/application/commands';
import { CommissionBase, LateCancelPolicy } from '../../domain/enums';

export const updateTenantSettingsCommandSchema = z
  .object({
    defaultPrepayDiscountPercent: z.number().min(0).max(50).optional(),
    prepayDiscountMethods: z
      .array(z.enum([PaymentMethod.PIX, PaymentMethod.CREDIT_CARD]))
      .max(2)
      .optional(),
    prepayDiscountPixPercent: z.number().min(0).max(50).nullable().optional(),
    holdMinutes: z.number().int().min(3).max(30).optional(),
    counterPixExpiresMinutes: z.number().int().min(3).max(60).optional(),
    minNoticeMinutes: z.number().int().min(0).max(1440).optional(),
    maxAdvanceDays: z.number().int().min(1).max(365).optional(),
    cancelDeadlineHours: z.number().int().min(0).max(168).optional(),
    lateCancelPolicy: z
      .enum([
        LateCancelPolicy.RETAIN_FULL,
        LateCancelPolicy.RETAIN_PARTIAL,
        LateCancelPolicy.REFUND,
      ])
      .optional(),
    requirePaymentToComplete: z.boolean().optional(),
    receptionManualDiscountLimitCents: z.number().int().min(0).max(2_147_483_647).nullable().optional(),
    commissionBase: z
      .enum([
        CommissionBase.GROSS_AFTER_DISCOUNT,
        CommissionBase.NET_AFTER_FEES,
      ])
      .optional(),
    marginAlertPercent: z.number().min(0).max(100).nullable().optional(),
  })
  .strict();

export type UpdateTenantSettingsCommandProps = z.infer<
  typeof updateTenantSettingsCommandSchema
>;

export class UpdateTenantSettingsCommand extends BaseCommand<UpdateTenantSettingsCommandProps> {
  constructor(rawInput: unknown) {
    super(updateTenantSettingsCommandSchema, rawInput);
  }
}
