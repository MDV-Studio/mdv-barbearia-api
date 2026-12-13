import { z } from 'zod';
import { BaseCommand } from '../../../../shared/application/commands/base.command';

const schema = z.object({
  amountCents: z.number().int().nonnegative().max(2_147_483_647),
  reason: z.string().trim().min(1),
}).strict();

export class ApplyManualDiscountCommand extends BaseCommand<z.infer<typeof schema>> {
  constructor(input: unknown) {
    super(schema, input);
  }
}
