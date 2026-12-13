import { Injectable } from '@nestjs/common';
import type { PrepayDiscountMode as PrismaPrepayDiscountMode } from '@prisma/client';
import { PrismaService } from '../../../../../shared/infra/prisma/prisma.service';
import type { ServiceItem } from '../../../domain/entities';
import type {
  CreateServiceRecordInput,
  ServiceRepository,
  UpdateServiceRecordInput,
} from '../../../domain/repositories';
import { ServiceItemMapper } from '../mappers/service-item.mapper';

@Injectable()
export class ServicePrismaRepository implements ServiceRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(
    tenantId: string,
    includeInactive: boolean,
  ): Promise<ServiceItem[]> {
    const rows = await this.prisma.client.service.findMany({
      where: {
        tenantId,
        ...(includeInactive ? {} : { active: true }),
      },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });

    return rows.map((row) => ServiceItemMapper.toDomain(row));
  }

  async findById(
    tenantId: string,
    serviceId: string,
  ): Promise<ServiceItem | null> {
    const row = await this.prisma.client.service.findFirst({
      where: {
        id: serviceId,
        tenantId,
      },
    });

    return row ? ServiceItemMapper.toDomain(row) : null;
  }

  async create(input: CreateServiceRecordInput): Promise<ServiceItem> {
    const created = await this.prisma.client.service.create({
      data: {
        tenantId: input.tenantId,
        name: input.name,
        description: input.description,
        category: input.category,
        durationMin: input.durationMin,
        priceCents: input.priceCents,
        prepayDiscountMode:
          input.prepayDiscountMode as PrismaPrepayDiscountMode,
        prepayDiscountPercent: input.prepayDiscountPercent,
        active: input.active,
        sortOrder: input.sortOrder,
      },
    });

    return ServiceItemMapper.toDomain(created);
  }

  async update(
    tenantId: string,
    serviceId: string,
    input: UpdateServiceRecordInput,
  ): Promise<ServiceItem> {
    const updated = await this.prisma.client.service.update({
      where: {
        id: serviceId,
        tenantId,
      },
      data: {
        name: input.name,
        description: input.description,
        category: input.category,
        durationMin: input.durationMin,
        priceCents: input.priceCents,
        prepayDiscountMode: input.prepayDiscountMode
          ? (input.prepayDiscountMode as PrismaPrepayDiscountMode)
          : undefined,
        prepayDiscountPercent: input.prepayDiscountPercent,
        active: input.active,
        sortOrder: input.sortOrder,
      },
    });

    return ServiceItemMapper.toDomain(updated);
  }
}
