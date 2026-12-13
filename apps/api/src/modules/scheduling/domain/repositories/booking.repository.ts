import type { BookingOperation } from '../enums/booking-operation.enum';
import type { BookingResult } from '../interfaces/booking-result.interface';
import type { NewBooking } from '../interfaces/new-booking.interface';

export const BOOKING_REPOSITORY = Symbol('BOOKING_REPOSITORY');

export interface BookingRepository {
  lockIntent(tenantId: string, operation: BookingOperation, key: string): Promise<void>;
  findResult(tenantId: string, operation: BookingOperation, key: string): Promise<{ requestHash: string; result: BookingResult } | null>;
  save(booking: NewBooking): Promise<void>;
}
