import { z } from 'zod';
import { BaseCommand } from '../../../../shared/application/commands';

export const setProfessionalServicesCommandSchema = z
  .object({
    services: z
      .array(
        z
          .object({
            serviceId: z.string().uuid(),
            durationOverrideMin: z
              .number()
              .int()
              .min(5)
              .max(480)
              .nullable()
              .optional()
              .default(null),
            priceOverrideCents: z
              .number()
              .int()
              .min(0)
              .max(10000000)
              .nullable()
              .optional()
              .default(null),
          })
          .strict(),
      )
      .max(100),
  })
  .strict()
  .refine(
    (data) => {
      const ids = data.services.map((item) => item.serviceId);
      return new Set(ids).size === ids.length;
    },
    {
      message: 'Não repita o mesmo serviceId na lista.',
      path: ['services'],
    },
  );

export type SetProfessionalServicesCommandProps = z.infer<
  typeof setProfessionalServicesCommandSchema
>;

export class SetProfessionalServicesCommand extends BaseCommand<SetProfessionalServicesCommandProps> {
  constructor(rawInput: unknown) {
    super(setProfessionalServicesCommandSchema, rawInput);
  }
}
