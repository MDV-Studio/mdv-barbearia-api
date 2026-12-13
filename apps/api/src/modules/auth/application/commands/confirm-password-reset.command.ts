import { z } from 'zod';
import { BaseCommand } from '../../../../shared/application/commands';
import { loginCommandSchema } from './login.command';

const schema = loginCommandSchema.pick({ tenantSlug: true }).extend({
  token: z.string().regex(/^[A-Za-z0-9_-]{43}$/, 'Informe o token de recuperação.'),
  newPassword: z.string().min(8).max(128),
}).strict();

export class ConfirmPasswordResetCommand extends BaseCommand<z.infer<typeof schema>> {
  constructor(input: unknown) {
    super(schema, input);
  }
}
