import { z } from 'zod';
import { BaseCommand } from '../../../../shared/application/commands';

export const acceptUserInviteCommandSchema = z
  .object({
    inviteToken: z.string().min(20),
    password: z.string().min(8).max(128),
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
