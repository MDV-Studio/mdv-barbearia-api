import { z } from 'zod';
import { BaseCommand } from '../../../../shared/application/commands';

export const listTimeOffsCommandSchema = z
  .object({
    from: z.string().datetime({ offset: true }).optional(),
    to: z.string().datetime({ offset: true }).optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.from && value.to && new Date(value.to) <= new Date(value.from)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['to'],
        message: 'A data final deve ser posterior à data inicial.',
      });
    }
  });

export type ListTimeOffsCommandProps = z.infer<typeof listTimeOffsCommandSchema>;

export class ListTimeOffsCommand extends BaseCommand<ListTimeOffsCommandProps> {
  constructor(rawInput: unknown) {
    super(listTimeOffsCommandSchema, rawInput);
  }
}
