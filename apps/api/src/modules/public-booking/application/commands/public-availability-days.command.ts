import { z } from 'zod';
import { BaseCommand } from '../../../../shared/application/commands/base.command';

const MAX_RANGE_DAYS = 62;

const schema = z
  .object({
    from: z.string().date(),
    to: z.string().date(),
    professionalId: z.union([z.literal('any'), z.string().uuid()]).default('any'),
    serviceIds: z
      .union([z.string(), z.array(z.string())])
      .transform((input) => (typeof input === 'string' ? input.split(',') : input))
      .pipe(z.array(z.string().uuid()).min(1)),
  })
  .strict()
  .superRefine((value, context) => {
    const startMs = Date.parse(`${value.from}T00:00:00Z`);
    const endMs = Date.parse(`${value.to}T00:00:00Z`);
    if (endMs < startMs) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['to'],
        message: 'A data final deve ser igual ou posterior à data inicial.',
      });
      return;
    }
    const spanDays = Math.floor((endMs - startMs) / 86_400_000) + 1;
    if (spanDays > MAX_RANGE_DAYS) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['to'],
        message: `O intervalo máximo permitido é de ${MAX_RANGE_DAYS} dias.`,
      });
    }
  });

export class PublicAvailabilityDaysCommand extends BaseCommand<z.infer<typeof schema>> {
  constructor(input: unknown) {
    super(schema, input);
  }
}
