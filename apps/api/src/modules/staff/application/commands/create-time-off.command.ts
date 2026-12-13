import { z } from 'zod';
import { BaseCommand } from '../../../../shared/application/commands';

export const createTimeOffCommandSchema = z
  .object({
    startsAt: z.string().datetime(),
    endsAt: z.string().datetime(),
    reason: z.string().trim().max(255).nullable().optional().default(null),
  })
  .strict()
  .refine(
    (data) => new Date(data.startsAt).getTime() < new Date(data.endsAt).getTime(),
    {
      message: 'startsAt deve ser anterior a endsAt.',
      path: ['endsAt'],
    },
  );

export type CreateTimeOffCommandProps = z.infer<
  typeof createTimeOffCommandSchema
>;

export class CreateTimeOffCommand extends BaseCommand<CreateTimeOffCommandProps> {
  constructor(rawInput: unknown) {
    super(createTimeOffCommandSchema, rawInput);
  }
}
