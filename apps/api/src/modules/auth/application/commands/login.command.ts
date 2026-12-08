import { z } from 'zod';
import { BaseCommand } from '../../../../shared/application/commands';

export const loginCommandSchema = z
  .object({
    tenantSlug: z.string().trim().toLowerCase().min(3).max(60),
    email: z.string().trim().toLowerCase().email(),
    password: z.string().min(1).max(128),
  })
  .strict();

export type LoginCommandProps = z.infer<typeof loginCommandSchema>;

export class LoginCommand extends BaseCommand<LoginCommandProps> {
  constructor(rawInput: unknown) {
    super(loginCommandSchema, rawInput);
  }
}
