import { z } from 'zod';
import { BaseCommand } from '../../../../shared/application/commands';

export const configureWhatsappAccountCommandSchema = z
  .object({
    wabaId: z.string().trim().min(5).max(100),
    phoneNumberId: z.string().trim().min(5).max(100),
    displayPhoneNumber: z.string().trim().max(30).nullable().optional(),
    accessToken: z.string().trim().min(20),
    botEnabled: z.boolean().optional().default(true),
    skipHealthCheck: z.boolean().optional().default(false),
  })
  .strict();

export type ConfigureWhatsappAccountCommandProps = z.infer<
  typeof configureWhatsappAccountCommandSchema
>;

export class ConfigureWhatsappAccountCommand extends BaseCommand<ConfigureWhatsappAccountCommandProps> {
  constructor(rawInput: unknown) {
    super(configureWhatsappAccountCommandSchema, rawInput);
  }
}
