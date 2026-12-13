import { z } from 'zod';
import { BaseCommand } from '../../../../shared/application/commands/base.command';
import type { CustomerUpdate } from '../../domain/interfaces/customer-update.interface';

const schema = z.object({
  name: z.string().trim().min(1).optional(),
  email: z.string().trim().email().nullable().optional(),
  birthday: z.string().date().nullable().optional(),
  notes: z.string().trim().nullable().optional(),
  whatsappOptIn: z.boolean().optional(),
}).strict().refine((input) => Object.keys(input).length > 0, 'Informe um campo para atualizar.');

export class UpdateCustomerCommand extends BaseCommand<CustomerUpdate> {
  constructor(input: unknown) {
    super(schema, input);
  }
}
