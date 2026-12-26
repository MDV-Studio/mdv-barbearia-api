import { z } from 'zod';
import { BaseCommand } from '../../../../shared/application/commands';
import { strongPasswordSchema } from './strong-password.schema';

export const acceptUserInviteCommandSchema = z
  .object({
    inviteToken: z.string().min(20, 'Token de convite inválido.'),
    password: strongPasswordSchema,
  })
  .strict();

export type AcceptUserInviteCommandProps = z.infer<
  typeof acceptUserInviteCommandSchema
>;

export class AcceptUserInviteCommand extends BaseCommand<AcceptUserInviteCommandProps> {
  constructor(rawInput: unknown) {
    super(acceptUserInviteCommandSchema, rawInput);
  }
}
