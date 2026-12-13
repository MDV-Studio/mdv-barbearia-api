import { z } from 'zod';
import { BaseCommand } from '../../../../shared/application/commands';

export const updateTenantProfileCommandSchema = z
  .object({
    description: z.string().trim().max(1000).nullable().optional(),
    address: z.string().trim().max(255).nullable().optional(),
    city: z.string().trim().max(100).nullable().optional(),
    state: z.string().trim().max(2).nullable().optional(),
    postalCode: z.string().trim().max(20).nullable().optional(),
    latitude: z.number().min(-90).max(90).nullable().optional(),
    longitude: z.number().min(-180).max(180).nullable().optional(),
    whatsappNumber: z
      .string()
      .trim()
      .regex(/^\+[1-9]\d{7,14}$/, 'Telefone deve estar no formato E.164 (ex.: +5582999999999).')
      .nullable()
      .optional(),
    instagramUrl: z.string().url().nullable().optional(),
    otherLinks: z.record(z.unknown()).nullable().optional(),
    openingHours: z.record(z.unknown()).nullable().optional(),
    logoUrl: z.string().url().nullable().optional(),
    coverUrl: z.string().url().nullable().optional(),
    gallery: z.array(z.string().url()).max(20).nullable().optional(),
  })
  .strict();

export type UpdateTenantProfileCommandProps = z.infer<
  typeof updateTenantProfileCommandSchema
>;

export class UpdateTenantProfileCommand extends BaseCommand<UpdateTenantProfileCommandProps> {
  constructor(rawInput: unknown) {
    super(updateTenantProfileCommandSchema, rawInput);
  }
}
