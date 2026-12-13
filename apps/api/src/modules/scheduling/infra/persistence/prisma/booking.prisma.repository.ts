import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../../../shared/infra/prisma/prisma.service';
import type { BookingOperation } from '../../../domain/enums/booking-operation.enum';
import { SlotUnavailableError } from '../../../domain/errors/slot-unavailable.error';
import type { BookingResult } from '../../../domain/interfaces/booking-result.interface';
import type { NewBooking } from '../../../domain/interfaces/new-booking.interface';
import type { BookingRepository } from '../../../domain/repositories/booking.repository';

@Injectable()
export class BookingPrismaRepository implements BookingRepository {
  constructor(private readonly prisma: PrismaService) {}

  async lockIntent(tenantId: string, operation: BookingOperation, key: string) {
    const scope = `booking:${tenantId}:${operation}:${key}`;
    await this.prisma.client.$queryRaw`
      SELECT true AS locked
      FROM pg_advisory_xact_lock(hashtextextended(${scope}, 0))
    `;
  }

  async findResult(tenantId: string, operation: BookingOperation, key: string) {
    const row = await this.prisma.client.bookingIdempotency.findUnique({
      where: { tenantId_operation_idempotencyKey: {
        tenantId, operation, idempotencyKey: key,
      } },
      select: { requestHash: true, response: true },
    });
    return row ? { requestHash: row.requestHash, result: row.response as unknown as BookingResult } : null;
  }

  async save({ tenantId, key, requestHash, source, operation, paymentMode, result }: NewBooking) {
    const db = this.prisma.client;
    try {
      await db.$executeRaw`
        INSERT INTO appointments (
          id, tenant_id, customer_id, professional_id, starts_at, ends_at,
          status, source, payment_mode, hold_expires_at,
          total_gross_cents, total_discount_cents, total_net_cents, updated_at
        ) VALUES (
          ${result.id}::uuid, ${tenantId}::uuid, ${result.customerId}::uuid,
          ${result.professionalId}::uuid, ${new Date(result.startsAt)}::timestamptz,
          ${new Date(result.endsAt)}::timestamptz, ${result.status}::"AppointmentStatus",
          ${source}::"AppointmentSource", ${paymentMode}::"PaymentMode",
          ${result.holdExpiresAt ? new Date(result.holdExpiresAt) : null}::timestamptz,
          ${result.totalGrossCents}, ${result.totalDiscountCents},
          ${result.totalNetCents}, now()
        )
      `;
    } catch (error: unknown) {
      if (error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2010' && error.meta?.code === '23P01') {
        throw new SlotUnavailableError();
      }
      throw error;
    }

    await db.appointmentItem.createMany({
      data: result.items.map((item) => ({ ...item, tenantId, appointmentId: result.id })),
    });
    await db.bookingIdempotency.create({
      data: {
        tenantId,
        operation,
        idempotencyKey: key,
        requestHash,
        appointmentId: result.id,
        response: { ...result, items: result.items.map((item) => ({ ...item })) },
      },
    });
  }
}
