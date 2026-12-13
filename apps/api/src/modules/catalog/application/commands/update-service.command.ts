import { PrepayDiscountMode } from '@mdv-barbearia-api/shared';
import { z } from 'zod';
import { BaseCommand } from '../../../../shared/application/commands';

export const updateServiceCommandSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    description: z.string().trim().max(500).nullable().optional(),
    category: z.string().trim().max(60).nullable().optional(),
    durationMin: z.number().int().min(5).max(480).optional(),
    priceCents: z.number().int().min(0).max(10000000).optional(),
    prepayDiscountMode: z
      .enum([
        PrepayDiscountMode.INHERIT,
        PrepayDiscountMode.CUSTOM,
        PrepayDiscountMode.NONE,
      ])
      .optional(),
    prepayDiscountPercent: z.number().min(0).max(50).nullable().optional(),
    active: z.boolean().optional(),
    sortOrder: z.number().int().min(0).max(9999).optional(),
  })
  .strict()
  .refine(
    (data) =>
      data.prepayDiscountMode !== PrepayDiscountMode.CUSTOM ||
      data.prepayDiscountPercent !== undefined,
    {
      message:
        'Informe prepayDiscountPercent ao alterar prepayDiscountMode para custom.',
      path: ['prepayDiscountPercent'],
    },
  );

export type UpdateServiceCommandProps = z.infer<
  typeof updateServiceCommandSchema
>;

export class UpdateServiceCommand extends BaseCommand<UpdateServiceCommandProps> {
  constructor(rawInput: unknown) {
    super(updateServiceCommandSchema, rawInput);
  }
}
