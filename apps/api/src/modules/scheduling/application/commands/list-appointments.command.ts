import { z } from 'zod';
import { BaseCommand } from '../../../../shared/application/commands/base.command';

const schema = z.object({
  from: z.string().datetime(),
  to: z.string().datetime(),
  professionalId: z.string().uuid().optional(),
}).strict().refine(({ from, to }) => Date.parse(from) < Date.parse(to), {
  path: ['to'],
  message: 'O fim do período deve ser posterior ao início.',
});

export class ListAppointmentsCommand extends BaseCommand<z.infer<typeof schema>> {
  constructor(input: unknown) {
    super(schema, input);
  }
}
