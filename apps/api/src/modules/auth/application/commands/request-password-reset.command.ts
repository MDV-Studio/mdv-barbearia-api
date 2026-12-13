import type { z } from 'zod';
import { BaseCommand } from '../../../../shared/application/commands';
import { loginCommandSchema } from './login.command';

const schema = loginCommandSchema.pick({ tenantSlug: true, email: true });

export class RequestPasswordResetCommand extends BaseCommand<z.infer<typeof schema>> {
  constructor(input: unknown) {
    super(schema, input);
  }
}
