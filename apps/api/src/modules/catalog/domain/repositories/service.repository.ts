import type { PrepayDiscountMode } from '@mdv-barbearia-api/shared';
import type { ServiceItem } from '../entities';

export const SERVICE_REPOSITORY = Symbol('SERVICE_REPOSITORY');

export interface CreateServiceRecordInput {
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
}

export interface UpdateServiceRecordInput {
  name?: string;
  description?: string | null;
  category?: string | null;
  durationMin?: number;
  priceCents?: number;
  prepayDiscountMode?: PrepayDiscountMode;
  prepayDiscountPercent?: number | null;
  active?: boolean;
  sortOrder?: number;
}

export interface ServiceRepository {
  findAll(tenantId: string, includeInactive: boolean): Promise<ServiceItem[]>;
  findById(tenantId: string, serviceId: string): Promise<ServiceItem | null>;
  create(input: CreateServiceRecordInput): Promise<ServiceItem>;
  update(
    tenantId: string,
    serviceId: string,
    input: UpdateServiceRecordInput,
  ): Promise<ServiceItem>;
}
