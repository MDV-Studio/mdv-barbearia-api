import { z } from 'zod';
import { BaseCommand } from '../../../../shared/application/commands/base.command';
import type { CustomerRegistration } from '../../domain/interfaces/customer-registration.interface';

export const customerRegistrationSchema = z.object({
  name: z.string().trim().min(1),
  phoneE164: z.string().trim().regex(/^\+[1-9]\d{1,14}$/, 'Informe o telefone no formato E.164.'),
  email: z.string().trim().email().optional(),
  whatsappOptIn: z.boolean().optional(),
}).strict();

export class FindOrCreateCustomerCommand extends BaseCommand<CustomerRegistration> {
  constructor(input: unknown) {
    super(customerRegistrationSchema, input);
  }
}
