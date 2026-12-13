export interface ProfessionalServiceLinkProps {
  id: string;
  tenantId: string;
  professionalId: string;
  serviceId: string;
  durationOverrideMin: number | null;
  priceOverrideCents: number | null;
}

export class ProfessionalServiceLink {
  readonly id: string;
  readonly tenantId: string;
  readonly professionalId: string;
  readonly serviceId: string;
  readonly durationOverrideMin: number | null;
  readonly priceOverrideCents: number | null;

  constructor(props: ProfessionalServiceLinkProps) {
    this.id = props.id;
    this.tenantId = props.tenantId;
    this.professionalId = props.professionalId;
    this.serviceId = props.serviceId;
    this.durationOverrideMin = props.durationOverrideMin;
    this.priceOverrideCents = props.priceOverrideCents;
  }
}
