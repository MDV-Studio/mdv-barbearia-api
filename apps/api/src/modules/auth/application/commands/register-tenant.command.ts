import { z } from 'zod';
import { BaseCommand } from '../../../../shared/application/commands';
import { strongPasswordSchema } from './strong-password.schema';

export const registerTenantCommandSchema = z
  .object({
    tenantName: z.string().trim().min(2).max(120),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .min(3)
      .max(60)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug deve conter apenas letras minúsculas, números e hífens.'),
    ownerEmail: z.string().trim().toLowerCase().email('Digite um e-mail válido.'),
    password: strongPasswordSchema,
    timezone: z.string().trim().min(3).max(64).default('America/Maceio'),
  })
  .strict();

export type RegisterTenantCommandProps = z.infer<
  typeof registerTenantCommandSchema
>;

export class RegisterTenantCommand extends BaseCommand<RegisterTenantCommandProps> {
  constructor(rawInput: unknown) {
    super(registerTenantCommandSchema, rawInput);
  }
}
