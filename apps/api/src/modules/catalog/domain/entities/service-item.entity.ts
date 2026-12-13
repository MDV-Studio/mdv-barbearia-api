import type { PrepayDiscountMode } from '@mdv-barbearia-api/shared';

export interface ServiceItemProps {
  id: string;
  tenantId: string;
  name: string;
  description: string | null;
  category: string | null;
  durationMin: number;
  priceCents: number;
  prepayDiscountMode: PrepayDiscountMode;
  prepayDiscountPercent: number | null;
  active: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

export class ServiceItem {
  readonly id: string;
  readonly tenantId: string;
  readonly name: string;
  readonly description: string | null;
  readonly category: string | null;
  readonly durationMin: number;
  readonly priceCents: number;
  readonly prepayDiscountMode: PrepayDiscountMode;
  readonly prepayDiscountPercent: number | null;
  readonly active: boolean;
  readonly sortOrder: number;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  constructor(props: ServiceItemProps) {
    this.id = props.id;
    this.tenantId = props.tenantId;
    this.name = props.name;
    this.description = props.description;
    this.category = props.category;
    this.durationMin = props.durationMin;
    this.priceCents = props.priceCents;
    this.prepayDiscountMode = props.prepayDiscountMode;
    this.prepayDiscountPercent = props.prepayDiscountPercent;
    this.active = props.active;
    this.sortOrder = props.sortOrder;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }
}
