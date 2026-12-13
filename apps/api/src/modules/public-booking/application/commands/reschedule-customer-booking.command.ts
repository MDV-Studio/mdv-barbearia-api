import { z } from 'zod';
import { BaseCommand } from '../../../../shared/application/commands/base.command';

const schema = z.object({ startsAt: z.string().datetime() }).strict();

export class RescheduleCustomerBookingCommand extends BaseCommand<z.infer<typeof schema>> {
  constructor(input: unknown) {
    super(schema, input);
  }
}
