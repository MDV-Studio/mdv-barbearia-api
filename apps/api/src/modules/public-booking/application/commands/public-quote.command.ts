import { z } from 'zod';
import { BaseCommand } from '../../../../shared/application/commands/base.command';

const schema = z.object({
  professionalId: z.string().uuid(),
  serviceIds: z.array(z.string().uuid()).min(1),
}).strict();

export class PublicQuoteCommand extends BaseCommand<z.infer<typeof schema>> {
  constructor(input: unknown) {
    super(schema, input);
  }
}
