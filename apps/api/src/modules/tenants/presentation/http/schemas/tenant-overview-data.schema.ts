import { z } from 'zod';
import { TenantStatus } from '../../../domain/enums';
import { tenantProfileDataSchema } from './tenant-profile-data.schema';
import { tenantSettingsDataSchema } from './tenant-settings-data.schema';

export const tenantOverviewDataSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  slug: z.string(),
  status: z.enum([
    TenantStatus.TRIAL,
    TenantStatus.ACTIVE,
    TenantStatus.SUSPENDED,
  ]),
  timezone: z.string(),
  trialEndsAt: z.string().datetime().nullable(),
  profile: tenantProfileDataSchema.nullable(),
  settings: tenantSettingsDataSchema.nullable(),
});

export type TenantOverviewData = z.infer<typeof tenantOverviewDataSchema>;
