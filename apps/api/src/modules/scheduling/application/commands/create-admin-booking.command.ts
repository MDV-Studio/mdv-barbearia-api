import { AppointmentSource } from '@mdv-barbearia-api/shared';
import { z } from 'zod';
import { BaseCommand } from '../../../../shared/application/commands/base.command';
import { customerRegistrationSchema } from '../../../customers/application/commands/find-or-create-customer.command';

export const bookingKeySchema = z.string().regex(
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
  'Informe um UUID v4 no cabeçalho Idempotency-Key.',
).transform((key) => key.toLowerCase());

export const bookingFields = {
  professionalId: z.string().uuid().transform((id) => id.toLowerCase()),
  serviceIds: z.array(z.string().uuid().transform((id) => id.toLowerCase())).min(1),
  startsAt: z.string().datetime({ offset: true }).transform((value) => new Date(value).toISOString()),
  customerId: z.string().uuid().transform((id) => id.toLowerCase()).optional(),
  customer: customerRegistrationSchema.optional(),
};

const bodySchema = z.object({
  ...bookingFields,
  source: z.enum([AppointmentSource.MANUAL, AppointmentSource.WALK_IN]),
}).strict().refine((body) => !(body.customer && body.customerId), {
  path: ['customer'],
  message: 'Informe somente um cliente ou seu identificador.',
}).refine((body) => body.source === AppointmentSource.WALK_IN || body.customer || body.customerId, {
  path: ['customer'],
  message: 'Informe o cliente para criar a reserva.',
});

const schema = z.object({ key: bookingKeySchema, body: bodySchema }).strict();

export class CreateAdminBookingCommand extends BaseCommand<z.infer<typeof schema>> {
  constructor(key: unknown, body: unknown) {
    super(schema, { key, body });
  }
}
