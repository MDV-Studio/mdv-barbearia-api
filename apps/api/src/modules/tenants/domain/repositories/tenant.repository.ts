import type {
  TenantOverview,
  TenantProfile,
  TenantSettings,
} from '../entities';
import type { CommissionBase, LateCancelPolicy } from '../enums';

export const TENANT_REPOSITORY = Symbol('TENANT_REPOSITORY');

export interface UpdateTenantProfileInput {
  description?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  postalCode?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  whatsappNumber?: string | null;
  instagramUrl?: string | null;
  otherLinks?: Record<string, unknown> | null;
  openingHours?: Record<string, unknown> | null;
  logoUrl?: string | null;
  coverUrl?: string | null;
  gallery?: string[] | null;
}

export interface UpdateTenantSettingsInput {
  defaultPrepayDiscountPercent?: number;
  prepayDiscountMethods?: string[];
  prepayDiscountPixPercent?: number | null;
  holdMinutes?: number;
  counterPixExpiresMinutes?: number;
  minNoticeMinutes?: number;
  maxAdvanceDays?: number;
  cancelDeadlineHours?: number;
  lateCancelPolicy?: LateCancelPolicy;
  requirePaymentToComplete?: boolean;
  receptionManualDiscountLimitCents?: number | null;
  commissionBase?: CommissionBase;
  marginAlertPercent?: number | null;
}

export interface TenantRepository {
  findOverviewById(tenantId: string): Promise<TenantOverview | null>;
  findSettingsByTenantId(tenantId: string): Promise<TenantSettings | null>;
  upsertProfile(
    tenantId: string,
    input: UpdateTenantProfileInput,
  ): Promise<TenantProfile>;
  upsertSettings(
    tenantId: string,
    input: UpdateTenantSettingsInput,
  ): Promise<TenantSettings>;
}
