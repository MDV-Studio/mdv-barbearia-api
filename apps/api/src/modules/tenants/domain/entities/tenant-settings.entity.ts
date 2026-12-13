import type { CommissionBase, LateCancelPolicy } from '../enums';

export interface TenantSettingsProps {
  tenantId: string;
  defaultPrepayDiscountPercent: number;
  prepayDiscountMethods: string[];
  prepayDiscountPixPercent: number | null;
  holdMinutes: number;
  counterPixExpiresMinutes: number;
  minNoticeMinutes: number;
  maxAdvanceDays: number;
  cancelDeadlineHours: number;
  lateCancelPolicy: LateCancelPolicy;
  requirePaymentToComplete: boolean;
  receptionManualDiscountLimitCents?: number | null;
  commissionBase: CommissionBase;
  marginAlertPercent: number | null;
  updatedAt: Date;
}

export class TenantSettings {
  readonly tenantId: string;
  readonly defaultPrepayDiscountPercent: number;
  readonly prepayDiscountMethods: string[];
  readonly prepayDiscountPixPercent: number | null;
  readonly holdMinutes: number;
  readonly counterPixExpiresMinutes: number;
  readonly minNoticeMinutes: number;
  readonly maxAdvanceDays: number;
  readonly cancelDeadlineHours: number;
  readonly lateCancelPolicy: LateCancelPolicy;
  readonly requirePaymentToComplete: boolean;
  readonly receptionManualDiscountLimitCents: number | null;
  readonly commissionBase: CommissionBase;
  readonly marginAlertPercent: number | null;
  readonly updatedAt: Date;

  constructor(props: TenantSettingsProps) {
    this.tenantId = props.tenantId;
    this.defaultPrepayDiscountPercent = props.defaultPrepayDiscountPercent;
    this.prepayDiscountMethods = props.prepayDiscountMethods;
    this.prepayDiscountPixPercent = props.prepayDiscountPixPercent;
    this.holdMinutes = props.holdMinutes;
    this.counterPixExpiresMinutes = props.counterPixExpiresMinutes;
    this.minNoticeMinutes = props.minNoticeMinutes;
    this.maxAdvanceDays = props.maxAdvanceDays;
    this.cancelDeadlineHours = props.cancelDeadlineHours;
    this.lateCancelPolicy = props.lateCancelPolicy;
    this.requirePaymentToComplete = props.requirePaymentToComplete;
    this.receptionManualDiscountLimitCents = props.receptionManualDiscountLimitCents ?? null;
    this.commissionBase = props.commissionBase;
    this.marginAlertPercent = props.marginAlertPercent;
    this.updatedAt = props.updatedAt;
  }
}
