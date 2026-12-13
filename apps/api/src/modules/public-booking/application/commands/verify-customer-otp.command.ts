import { z } from 'zod';
import { BaseCommand } from '../../../../shared/application/commands/base.command';
import { otpPhoneSchema } from './request-customer-otp.command';

const schema = z.object({
  phoneE164: otpPhoneSchema,
  code: z.string().regex(/^\d{6}$/, 'Informe o código de seis dígitos.'),
}).strict();

export class VerifyCustomerOtpCommand extends BaseCommand<z.infer<typeof schema>> {
  constructor(input: unknown) {
    super(schema, input);
  }
}
