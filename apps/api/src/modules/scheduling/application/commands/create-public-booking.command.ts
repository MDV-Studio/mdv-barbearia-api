import { AppointmentSource, PaymentMethod, PaymentMode } from '@mdv-barbearia-api/shared';
import { z } from 'zod';
import { BaseCommand } from '../../../../shared/application/commands/base.command';
import { customerRegistrationSchema } from '../../../customers/application/commands/find-or-create-customer.command';
import { bookingFields, bookingKeySchema } from './create-admin-booking.command';

const bodySchema = z.object({
  professionalId: bookingFields.professionalId,
  serviceIds: bookingFields.serviceIds,
  startsAt: bookingFields.startsAt,
  customer: customerRegistrationSchema,
  paymentMode: z.literal(PaymentMode.ON_SITE),
  paymentMethod: z.literal(PaymentMethod.OTHER).optional(),
}).strict().transform(({ professionalId, serviceIds, startsAt, customer }) => ({
  professionalId, serviceIds, startsAt, customer, customerId: undefined, source: AppointmentSource.WEB,
}));

const schema = z.object({ key: bookingKeySchema, body: bodySchema }).strict();

export class CreatePublicBookingCommand extends BaseCommand<z.output<typeof schema>> {
  constructor(key: unknown, body: unknown) {
    super(schema, { key, body });
  }
}
