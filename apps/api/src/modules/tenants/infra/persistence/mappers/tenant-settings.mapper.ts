import type { TenantSettings as PrismaTenantSettings } from '@prisma/client';
import { TenantSettings } from '../../../domain/entities';
import type { CommissionBase, LateCancelPolicy } from '../../../domain/enums';

export class TenantSettingsMapper {
  static toDomain(raw: PrismaTenantSettings): TenantSettings {
    return new TenantSettings({
      tenantId: raw.tenantId,
      defaultPrepayDiscountPercent: Number(raw.defaultPrepayDiscountPercent),
      prepayDiscountMethods: [...raw.prepayDiscountMethods],
      prepayDiscountPixPercent:
        raw.prepayDiscountPixPercent !== null
          ? Number(raw.prepayDiscountPixPercent)
          : null,
      holdMinutes: raw.holdMinutes,
      counterPixExpiresMinutes: raw.counterPixExpiresMinutes,
      minNoticeMinutes: raw.minNoticeMinutes,
      maxAdvanceDays: raw.maxAdvanceDays,
      cancelDeadlineHours: raw.cancelDeadlineHours,
      lateCancelPolicy: raw.lateCancelPolicy as LateCancelPolicy,
      requirePaymentToComplete: raw.requirePaymentToComplete,
      receptionManualDiscountLimitCents: raw.receptionManualDiscountLimitCents,
      commissionBase: raw.commissionBase as CommissionBase,
      marginAlertPercent:
        raw.marginAlertPercent !== null ? Number(raw.marginAlertPercent) : null,
      updatedAt: raw.updatedAt,
    });
  }
}
