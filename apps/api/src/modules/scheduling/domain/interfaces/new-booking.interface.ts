import type { AppointmentSource, PaymentMode } from '@mdv-barbearia-api/shared';
import type { BookingOperation } from '../enums/booking-operation.enum';
import type { BookingResult } from './booking-result.interface';

export interface NewBooking {
  tenantId: string;
  key: string;
  requestHash: string;
  source: AppointmentSource;
  operation: BookingOperation;
  paymentMode: PaymentMode;
  result: BookingResult;
}
