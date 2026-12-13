import { createHash, randomUUID } from 'node:crypto';
import {
  AppointmentFinancialStatus, AppointmentSource, AppointmentStatus, calculateQuote,
  PaymentChannel, PaymentMethod, PaymentMode, UserRole,
} from '@mdv-barbearia-api/shared';
import { Inject, Injectable } from '@nestjs/common';
import { ResourceNotFoundError } from '../../../../shared/domain/errors';
import type { AuthenticatedUser } from '../../../../shared/domain/interfaces';
import { AUDIT_LOGGER, UNIT_OF_WORK, type AuditLogger, type UnitOfWork } from '../../../../shared/domain/ports';
import { FindOrCreateCustomerCommand } from '../../../customers/application/commands/find-or-create-customer.command';
import { FindOrCreateCustomerUseCase } from '../../../customers/application/use-cases/find-or-create-customer.use-case';
import { GetCustomerUseCase } from '../../../customers/application/use-cases/get-customer.use-case';
import { BookingOperation } from '../../domain/enums/booking-operation.enum';
import { BookingIdempotencyConflictError } from '../../domain/errors/booking-idempotency-conflict.error';
import { BookingPriceChangedError } from '../../domain/errors/booking-price-changed.error';
import { SlotUnavailableError } from '../../domain/errors/slot-unavailable.error';
import { AVAILABILITY_CACHE, type AvailabilityCache } from '../../domain/gateways/availability-cache.gateway';
import { HOLD_SCHEDULER, type HoldScheduler } from '../../domain/gateways/hold-scheduler.gateway';
import { SLOT_LOCK, type SlotLock } from '../../domain/gateways/slot-lock.gateway';
import type { BookingResult } from '../../domain/interfaces/booking-result.interface';
import { BOOKING_REPOSITORY, type BookingRepository } from '../../domain/repositories/booking.repository';
import { AVAILABILITY_REPOSITORY, type AvailabilityRepository } from '../../domain/repositories/availability.repository';
import { calculateAvailability } from '../../domain/services/calculate-availability';
import { MINUTE_MS, SchedulingCalendar } from '../../domain/services/scheduling-calendar';
import type { CreateAdminBookingCommand } from '../commands/create-admin-booking.command';
import type { CreateOnlineHoldCommand } from '../commands/create-online-hold.command';
import type { CreatePublicBookingCommand } from '../commands/create-public-booking.command';
import type { CreateWhatsappBookingCommand } from '../commands/create-whatsapp-booking.command';

@Injectable()
export class CreateBookingUseCase {
  constructor(
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(BOOKING_REPOSITORY) private readonly bookings: BookingRepository,
    @Inject(AVAILABILITY_REPOSITORY) private readonly availability: AvailabilityRepository,
    @Inject(AVAILABILITY_CACHE) private readonly cache: AvailabilityCache,
    @Inject(SLOT_LOCK) private readonly slotLock: SlotLock,
    @Inject(HOLD_SCHEDULER) private readonly holdScheduler: HoldScheduler,
    @Inject(AUDIT_LOGGER) private readonly audit: AuditLogger,
    private readonly findOrCreateCustomer: FindOrCreateCustomerUseCase,
    private readonly getCustomer: GetCustomerUseCase,
  ) {}

  execute(user: AuthenticatedUser, command: CreateAdminBookingCommand): Promise<BookingResult> {
    if (user.role === UserRole.PROFESSIONAL && user.professionalId !== command.props.body.professionalId) {
      throw new ResourceNotFoundError('Profissional não encontrado.');
    }
    return this.create(user.tenantId, BookingOperation.ADMIN, command, user.userId);
  }

  hold(tenantId: string, command: CreateOnlineHoldCommand): Promise<BookingResult> {
    const operation = command.props.body.source === AppointmentSource.WEB
      ? BookingOperation.PUBLIC : BookingOperation.WHATSAPP;
    return this.create(tenantId, operation, command);
  }

  bookOnSite(tenantId: string, command: CreatePublicBookingCommand | CreateWhatsappBookingCommand): Promise<BookingResult> {
    const operation = command.props.body.source === AppointmentSource.WHATSAPP_BOT
      ? BookingOperation.WHATSAPP : BookingOperation.PUBLIC;
    return this.create(tenantId, operation, command);
  }

  private async create(
    tenantId: string,
    operation: BookingOperation,
    command: CreateAdminBookingCommand | CreateOnlineHoldCommand | CreatePublicBookingCommand | CreateWhatsappBookingCommand,
    userId?: string,
  ): Promise<BookingResult> {
    const { key, body } = command.props;
    const { startsAt, professionalId, serviceIds, customer, customerId, source } = body;
    const online = 'paymentMethod' in body;
    const paymentMode = online ? PaymentMode.PREPAID_FULL : PaymentMode.ON_SITE;
    const requestHash = createHash('sha256').update(JSON.stringify(body)).digest('hex');
    const acquiredLocks: (() => Promise<void>)[] = [];
    try {
      const booking = await this.unitOfWork.runInTenantTransaction(tenantId, async () => {
        await this.bookings.lockIntent(tenantId, operation, key);
        const existing = await this.bookings.findResult(tenantId, operation, key);
        if (existing) {
          if (existing.requestHash !== requestHash) {
            throw new BookingIdempotencyConflictError();
          }
          return { result: existing.result, date: null };
        }

        const release = await this.slotLock.acquire(tenantId, professionalId, startsAt);
        if (!release) {
          throw new SlotUnavailableError();
        }
        acquiredLocks.push(release);

        const settings = await this.availability.settings(tenantId, professionalId, serviceIds);
        if (!settings) {
          throw new ResourceNotFoundError('Profissional ou serviços indisponíveis.');
        }

        const calendar = new SchedulingCalendar(settings.timezone);
        const date = new Date(calendar.localMinute(Date.parse(startsAt))).toISOString().slice(0, 10);
        const day = await this.availability.day(tenantId, professionalId, date, settings.timezone);
        const walkIn = source === AppointmentSource.WALK_IN;
        const slots = calculateAvailability(professionalId, date, day, settings, new Date(), walkIn ? startsAt : undefined);
        const slot = slots.find((candidate) => candidate.startsAt === startsAt);
        if (!slot) {
          throw new SlotUnavailableError();
        }

        const registeredCustomer = customer
          ? await this.findOrCreateCustomer.executeInTenantTransaction(
            tenantId, new FindOrCreateCustomerCommand(customer), operation,
          )
          : customerId ? await this.getCustomer.findInTenantTransaction(tenantId, customerId) : null;
        const quote = calculateQuote({
          items: settings.items,
          paymentMode,
          paymentChannel: online ? PaymentChannel.ONLINE_PSP : PaymentChannel.CASH_REGISTER,
          paymentMethod: online ? body.paymentMethod : PaymentMethod.OTHER,
          settings: settings.pricing,
        });
        if ('expectedTotalCents' in body && body.expectedTotalCents !== quote.totalNetCents) {
          throw new BookingPriceChangedError(quote.totalNetCents);
        }
        const result: BookingResult = {
          id: randomUUID(),
          ...slot,
          customerId: registeredCustomer?.id ?? null,
          status: online ? AppointmentStatus.HOLD : walkIn ? AppointmentStatus.IN_PROGRESS : AppointmentStatus.CONFIRMED,
          financialStatus: AppointmentFinancialStatus.UNPAID,
          totalGrossCents: quote.totalGrossCents,
          totalDiscountCents: quote.totalDiscountCents,
          totalNetCents: quote.totalNetCents,
          paidTotalCents: 0,
          holdExpiresAt: online ? new Date(Date.now() + settings.holdMinutes * MINUTE_MS).toISOString() : null,
          items: quote.items,
        };
        await this.bookings.save({ tenantId, key, requestHash, source, operation, paymentMode, result });
        await this.audit.record({
          tenantId, userId, entity: 'appointment', entityId: result.id,
          action: 'appointment.created',
          after: { source, status: result.status, totalNetCents: result.totalNetCents },
        });
        return { result, date };
      });
      if (booking.date) {
        await this.cache.invalidate(tenantId, professionalId, booking.date);
        if (booking.result.holdExpiresAt) {
          await this.holdScheduler.schedule(
            { tenantId, appointmentId: booking.result.id },
            new Date(booking.result.holdExpiresAt),
          );
        }
      }
      return booking.result;
    } finally {
      await Promise.all(acquiredLocks.map((release) => release()));
    }
  }
}
