import type { TenantStatus } from '../enums';
import type { TenantProfile } from './tenant-profile.entity';
import type { TenantSettings } from './tenant-settings.entity';

export interface TenantOverviewProps {
  id: string;
  name: string;
  slug: string;
  status: TenantStatus;
  timezone: string;
  trialEndsAt: Date | null;
  profile: TenantProfile | null;
  settings: TenantSettings | null;
}

export class TenantOverview {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly status: TenantStatus;
  readonly timezone: string;
  readonly trialEndsAt: Date | null;
  readonly profile: TenantProfile | null;
  readonly settings: TenantSettings | null;

  constructor(props: TenantOverviewProps) {
    this.id = props.id;
    this.name = props.name;
    this.slug = props.slug;
    this.status = props.status;
    this.timezone = props.timezone;
    this.trialEndsAt = props.trialEndsAt;
    this.profile = props.profile;
    this.settings = props.settings;
  }
}
