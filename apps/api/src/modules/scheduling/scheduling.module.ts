import { Module } from '@nestjs/common';
import { CustomersModule } from '../customers/customers.module';
import { AddAppointmentItemUseCase } from './application/use-cases/add-appointment-item.use-case';
import { ApplyManualDiscountUseCase } from './application/use-cases/apply-manual-discount.use-case';
import { UpdateAppointmentUseCase } from './application/use-cases/update-appointment.use-case';
import { CreateBookingUseCase } from './application/use-cases/create-booking.use-case';
import { GetAppointmentUseCase } from './application/use-cases/get-appointment.use-case';
import { ListAppointmentsUseCase } from './application/use-cases/list-appointments.use-case';
import { ListCustomerAppointmentsUseCase } from './application/use-cases/list-customer-appointments.use-case';
import { GetAvailabilityUseCase } from './application/use-cases/get-availability.use-case';
import { QuoteBookingUseCase } from './application/use-cases/quote-booking.use-case';
import { ExpireHoldUseCase } from './application/use-cases/expire-hold.use-case';
import { RecoverExpiredHoldsUseCase } from './application/use-cases/recover-expired-holds.use-case';
import { AVAILABILITY_CACHE } from './domain/gateways/availability-cache.gateway';
import { HOLD_SCHEDULER } from './domain/gateways/hold-scheduler.gateway';
import { SLOT_LOCK } from './domain/gateways/slot-lock.gateway';
import { BOOKING_REPOSITORY } from './domain/repositories/booking.repository';
import { APPOINTMENT_READER } from './domain/repositories/appointment-reader.repository';
import { APPOINTMENT_WRITER } from './domain/repositories/appointment-writer.repository';
import { AVAILABILITY_REPOSITORY } from './domain/repositories/availability.repository';
import { EXPIRED_HOLDS_REPOSITORY } from './domain/repositories/expired-holds.repository';
import { RedisAvailabilityCacheGateway } from './infra/cache/redis-availability-cache.gateway';
import { RedisSlotLockGateway } from './infra/cache/redis-slot-lock.gateway';
import { BookingPrismaRepository } from './infra/persistence/prisma/booking.prisma.repository';
import { AppointmentReaderPrismaRepository } from './infra/persistence/prisma/appointment-reader.prisma.repository';
import { AppointmentWriterPrismaRepository } from './infra/persistence/prisma/appointment-writer.prisma.repository';
import { AvailabilityPrismaRepository } from './infra/persistence/prisma/availability.prisma.repository';
import { ExpiredHoldsPrismaRepository } from './infra/persistence/prisma/expired-holds.prisma.repository';
import { ExpireHoldWorker } from './infra/queues/expire-hold.worker';
import { AppointmentsController } from './presentation/http/controllers/appointments.controller';

@Module({
  imports: [CustomersModule],
  controllers: [AppointmentsController],
  providers: [
    { provide: AVAILABILITY_REPOSITORY, useClass: AvailabilityPrismaRepository },
    { provide: AVAILABILITY_CACHE, useClass: RedisAvailabilityCacheGateway },
    { provide: SLOT_LOCK, useClass: RedisSlotLockGateway },
    { provide: BOOKING_REPOSITORY, useClass: BookingPrismaRepository },
    { provide: HOLD_SCHEDULER, useExisting: ExpireHoldWorker },
    { provide: APPOINTMENT_READER, useClass: AppointmentReaderPrismaRepository },
    { provide: APPOINTMENT_WRITER, useClass: AppointmentWriterPrismaRepository },
    { provide: EXPIRED_HOLDS_REPOSITORY, useClass: ExpiredHoldsPrismaRepository },
    GetAvailabilityUseCase,
    QuoteBookingUseCase,
    CreateBookingUseCase,
    GetAppointmentUseCase,
    ListAppointmentsUseCase,
    ListCustomerAppointmentsUseCase,
    AddAppointmentItemUseCase,
    ApplyManualDiscountUseCase,
    UpdateAppointmentUseCase,
    ExpireHoldUseCase,
    RecoverExpiredHoldsUseCase,
    ExpireHoldWorker,
  ],
  exports: [CreateBookingUseCase, GetAvailabilityUseCase, QuoteBookingUseCase, ListCustomerAppointmentsUseCase, UpdateAppointmentUseCase],
})
export class SchedulingModule {}
