import { AppointmentStatus } from '@mdv-barbearia-api/shared';
import { z } from 'zod';
import { BaseCommand } from '../../../../shared/application/commands/base.command';

const schema = z.union([
  z.object({ startsAt: z.string().datetime() }).strict(),
  z.object({
    status: z.enum([
      AppointmentStatus.IN_PROGRESS, AppointmentStatus.COMPLETED,
      AppointmentStatus.NO_SHOW, AppointmentStatus.CANCELLED,
    ]),
    cancelReason: z.string().trim().min(1).optional(),
  }).strict().refine((input) => !input.cancelReason || input.status === AppointmentStatus.CANCELLED, {
    path: ['cancelReason'],
    message: 'O motivo de cancelamento exige status cancelado.',
  }),
]);

export class UpdateAppointmentCommand extends BaseCommand<z.infer<typeof schema>> {
  constructor(input: unknown) {
    super(schema, input);
  }
}
