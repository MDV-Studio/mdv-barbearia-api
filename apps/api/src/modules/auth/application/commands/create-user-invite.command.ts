import { UserRole } from '@mdv-barbearia-api/shared';
import { z } from 'zod';
import { BaseCommand } from '../../../../shared/application/commands';

export const createUserInviteCommandSchema = z
  .object({
    email: z.string().trim().toLowerCase().email(),
    role: z.enum([UserRole.PROFESSIONAL, UserRole.RECEPTION]),
    professionalId: z.string().uuid().nullable().optional().default(null),
    canRegisterPayments: z.boolean().optional().default(true),
    expiresInHours: z.number().int().min(1).max(168).optional().default(72),
  })
  .strict();

export type CreateUserInviteCommandProps = z.infer<
  typeof createUserInviteCommandSchema
>;

export class CreateUserInviteCommand extends BaseCommand<CreateUserInviteCommandProps> {
  constructor(rawInput: unknown) {
    super(createUserInviteCommandSchema, rawInput);
  }
}
