export interface TenantProfileProps {
  tenantId: string;
  description: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  latitude: number | null;
  longitude: number | null;
  whatsappNumber: string | null;
  instagramUrl: string | null;
  otherLinks: Record<string, unknown> | null;
  openingHours: Record<string, unknown> | null;
  logoUrl: string | null;
  coverUrl: string | null;
  gallery: string[] | null;
  updatedAt: Date;
}

export class TenantProfile {
  readonly tenantId: string;
  readonly description: string | null;
  readonly address: string | null;
  readonly city: string | null;
  readonly state: string | null;
  readonly postalCode: string | null;
  readonly latitude: number | null;
  readonly longitude: number | null;
  readonly whatsappNumber: string | null;
  readonly instagramUrl: string | null;
  readonly otherLinks: Record<string, unknown> | null;
  readonly openingHours: Record<string, unknown> | null;
  readonly logoUrl: string | null;
  readonly coverUrl: string | null;
  readonly gallery: string[] | null;
  readonly updatedAt: Date;

  constructor(props: TenantProfileProps) {
    this.tenantId = props.tenantId;
    this.description = props.description;
    this.address = props.address;
    this.city = props.city;
    this.state = props.state;
    this.postalCode = props.postalCode;
    this.latitude = props.latitude;
    this.longitude = props.longitude;
    this.whatsappNumber = props.whatsappNumber;
    this.instagramUrl = props.instagramUrl;
    this.otherLinks = props.otherLinks;
    this.openingHours = props.openingHours;
    this.logoUrl = props.logoUrl;
    this.coverUrl = props.coverUrl;
    this.gallery = props.gallery;
    this.updatedAt = props.updatedAt;
  }
}
