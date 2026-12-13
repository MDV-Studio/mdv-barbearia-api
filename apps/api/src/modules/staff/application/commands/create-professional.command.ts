import { z } from 'zod';
import { BaseCommand } from '../../../../shared/application/commands';

export const createProfessionalCommandSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    bio: z.string().trim().max(500).nullable().optional().default(null),
    photoUrl: z.string().url().nullable().optional().default(null),
    active: z.boolean().optional().default(true),
    sortOrder: z.number().int().min(0).max(9999).optional().default(0),
  })
  .strict();

export type CreateProfessionalCommandProps = z.infer<
  typeof createProfessionalCommandSchema
>;

export class CreateProfessionalCommand extends BaseCommand<CreateProfessionalCommandProps> {
  constructor(rawInput: unknown) {
    super(createProfessionalCommandSchema, rawInput);
  }
}
