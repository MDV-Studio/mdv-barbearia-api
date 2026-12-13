import { AppointmentSource, PaymentMethod } from '@mdv-barbearia-api/shared';
import { z } from 'zod';
import { BaseCommand } from '../../../../shared/application/commands/base.command';
import { bookingFields, bookingKeySchema } from './create-admin-booking.command';

const bodySchema = z.object({
  ...bookingFields,
  source: z.enum([AppointmentSource.WEB, AppointmentSource.WHATSAPP_BOT]),
  paymentMethod: z.enum([PaymentMethod.PIX, PaymentMethod.CREDIT_CARD]),
}).strict().refine((body) => Boolean(body.customer) !== Boolean(body.customerId), {
  path: ['customer'],
  message: 'Informe o cliente ou seu identificador.',
});

const schema = z.object({ key: bookingKeySchema, body: bodySchema }).strict();

export class CreateOnlineHoldCommand extends BaseCommand<z.infer<typeof schema>> {
  constructor(key: unknown, body: unknown) {
    super(schema, { key, body });
  }
}
