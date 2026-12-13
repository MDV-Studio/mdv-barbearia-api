import { z } from 'zod';
import { BaseCommand } from '../../../../shared/application/commands';

export const updateProfessionalCommandSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    bio: z.string().trim().max(500).nullable().optional(),
    photoUrl: z.string().url().nullable().optional(),
    active: z.boolean().optional(),
    sortOrder: z.number().int().min(0).max(9999).optional(),
  })
  .strict();

export type UpdateProfessionalCommandProps = z.infer<
  typeof updateProfessionalCommandSchema
>;

export class UpdateProfessionalCommand extends BaseCommand<UpdateProfessionalCommandProps> {
  constructor(rawInput: unknown) {
    super(updateProfessionalCommandSchema, rawInput);
  }
}
