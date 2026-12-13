import { z } from 'zod';
import { BaseCommand } from '../../../../shared/application/commands/base.command';

export const otpPhoneSchema = z.string().trim().regex(/^\+[1-9]\d{1,14}$/, 'Informe um telefone no formato E.164.');
const schema = z.object({ phoneE164: otpPhoneSchema }).strict();

export class RequestCustomerOtpCommand extends BaseCommand<z.infer<typeof schema>> {
  constructor(input: unknown) {
    super(schema, input);
  }
}
