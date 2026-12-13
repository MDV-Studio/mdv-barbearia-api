import { Injectable } from '@nestjs/common';
import { AppointmentStatus, PaymentStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../../../../shared/infra/prisma/prisma.service';
import type { CustomerRegistration } from '../../../domain/interfaces/customer-registration.interface';
import type { CustomerUpdate } from '../../../domain/interfaces/customer-update.interface';
import type { CustomerRepository } from '../../../domain/repositories/customer.repository';
import { CustomerMapper } from '../mappers/customer.mapper';

@Injectable()
export class CustomerPrismaRepository implements CustomerRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findOrCreate(tenantId: string, input: CustomerRegistration, consentSource: string) {
    const db = this.prisma.client.customer;
    const { name, phoneE164, email, whatsappOptIn } = input;
    const consent = this.consentValues(whatsappOptIn, consentSource);
    const inserted = await db.createMany({
      data: { tenantId, name, phoneE164, email, ...consent },
      skipDuplicates: true,
    });
    const where = { tenantId_phoneE164: { tenantId, phoneE164 } };

    if (!inserted.count && whatsappOptIn !== undefined) {
      return CustomerMapper.toDomain(await db.update({ where, data: consent }));
    }
    return CustomerMapper.toDomain(await db.findUniqueOrThrow({ where }));
  }

  async list(tenantId: string, search?: string) {
    const rows = await this.prisma.client.customer.findMany({
      where: {
        tenantId,
        OR: search ? [
          { name: { contains: search, mode: 'insensitive' } },
          { phoneE164: { contains: search } },
        ] : undefined,
      },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
    return rows.map(CustomerMapper.toDomain);
  }

  async findByPhone(tenantId: string, phoneE164: string) {
    const row = await this.prisma.client.customer.findUnique({
      where: { tenantId_phoneE164: { tenantId, phoneE164 } },
    });
    return row ? CustomerMapper.toDomain(row) : null;
  }

  async findById(tenantId: string, id: string) {
    const row = await this.prisma.client.customer.findUnique({ where: { id, tenantId } });
    return row ? CustomerMapper.toDomain(row) : null;
  }

  async history(tenantId: string, customerId: string, professionalId?: string) {
    const rows = await this.prisma.client.appointment.findMany({
      where: { tenantId, customerId, professionalId },
      orderBy: [{ startsAt: 'desc' }, { id: 'desc' }],
      select: {
        id: true,
        professionalId: true,
        startsAt: true,
        status: true,
        financialStatus: true,
        paidTotalCents: true,
        payments: {
          where: { tenantId, status: { in: [PaymentStatus.paid, PaymentStatus.partially_refunded] } },
          select: { method: true },
        },
      },
    });

    const methodCounts = new Map<string, number>();
    let noShowCount = 0;
    let totalSpentCents = 0;
    const appointments = rows.map(({ payments, paidTotalCents, startsAt, ...appointment }) => {
      if (appointment.status === AppointmentStatus.no_show) {
        noShowCount++;
      }
      totalSpentCents += paidTotalCents;
      for (const { method } of payments) {
        methodCounts.set(method, (methodCounts.get(method) ?? 0) + 1);
      }
      return { ...appointment, startsAt: startsAt.toISOString() };
    });
    const preferredPaymentMethods = [...methodCounts.entries()]
      .sort(([leftMethod, leftCount], [rightMethod, rightCount]) =>
        rightCount - leftCount || leftMethod.localeCompare(rightMethod),
      )
      .map(([method]) => method);

    return { appointments, noShowCount, totalSpentCents, preferredPaymentMethods };
  }

  async update(tenantId: string, id: string, input: CustomerUpdate) {
    const { birthday, whatsappOptIn, ...profile } = input;
    try {
      const row = await this.prisma.client.customer.update({
        where: { id, tenantId },
        data: {
          ...profile,
          birthday: birthday ? new Date(birthday) : birthday,
          ...this.consentValues(whatsappOptIn, 'admin'),
        },
      });
      return CustomerMapper.toDomain(row);
    } catch (error: unknown) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        return null;
      }
      throw error;
    }
  }

  private consentValues(value: boolean | undefined, source: string) {
    if (value === undefined) {
      return {};
    }
    const now = new Date();
    return value
      ? { whatsappOptIn: true, optInAt: now, optInSource: source }
      : { whatsappOptIn: false, optOutAt: now };
  }
}
