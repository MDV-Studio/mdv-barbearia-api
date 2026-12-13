import { AppointmentSource } from '@mdv-barbearia-api/shared';
import { z } from 'zod';
import { BaseCommand } from '../../../../shared/application/commands/base.command';
import { bookingFields, bookingKeySchema } from './create-admin-booking.command';

const bodySchema = z.object({
  professionalId: bookingFields.professionalId,
  serviceIds: bookingFields.serviceIds,
  startsAt: bookingFields.startsAt,
  customerId: z.string().uuid(),
  expectedTotalCents: z.number().int().nonnegative(),
}).strict().transform((body) => ({ ...body, customer: undefined, source: AppointmentSource.WHATSAPP_BOT }));

const schema = z.object({ key: bookingKeySchema, body: bodySchema }).strict();

export class CreateWhatsappBookingCommand extends BaseCommand<z.output<typeof schema>> {
  constructor(key: unknown, body: unknown) {
    super(schema, { key, body });
  }
}
