import { z } from 'zod';
import { BaseCommand } from '../../../../shared/application/commands/base.command';

const schema = z.object({
  date: z.string().date(),
  professionalId: z.union([z.literal('any'), z.string().uuid()]).default('any'),
  serviceIds: z.union([z.string(), z.array(z.string())])
    .transform((input) => typeof input === 'string' ? input.split(',') : input)
    .pipe(z.array(z.string().uuid()).min(1)),
}).strict();

export class PublicAvailabilityCommand extends BaseCommand<z.infer<typeof schema>> {
  constructor(input: unknown) {
    super(schema, input);
  }
}
