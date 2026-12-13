import { PrepayDiscountMode } from '@mdv-barbearia-api/shared';
import { z } from 'zod';
import { BaseCommand } from '../../../../shared/application/commands';

export const createServiceCommandSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    description: z.string().trim().max(500).nullable().optional().default(null),
    category: z.string().trim().max(60).nullable().optional().default(null),
    durationMin: z.number().int().min(5).max(480),
    priceCents: z.number().int().min(0).max(10000000),
    prepayDiscountMode: z
      .enum([
        PrepayDiscountMode.INHERIT,
        PrepayDiscountMode.CUSTOM,
        PrepayDiscountMode.NONE,
      ])
      .optional()
      .default(PrepayDiscountMode.INHERIT),
    prepayDiscountPercent: z
      .number()
      .min(0)
      .max(50)
      .nullable()
      .optional()
      .default(null),
    active: z.boolean().optional().default(true),
    sortOrder: z.number().int().min(0).max(9999).optional().default(0),
  })
  .strict()
  .refine(
    (data) =>
      data.prepayDiscountMode !== PrepayDiscountMode.CUSTOM ||
      data.prepayDiscountPercent !== null,
    {
      message:
        'prepayDiscountPercent é obrigatório quando prepayDiscountMode for custom.',
      path: ['prepayDiscountPercent'],
    },
  );

export type CreateServiceCommandProps = z.infer<
  typeof createServiceCommandSchema
>;

export class CreateServiceCommand extends BaseCommand<CreateServiceCommandProps> {
  constructor(rawInput: unknown) {
    super(createServiceCommandSchema, rawInput);
  }
}
