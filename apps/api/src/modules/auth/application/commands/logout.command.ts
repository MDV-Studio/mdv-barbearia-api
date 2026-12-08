import { z } from 'zod';
import { BaseCommand } from '../../../../shared/application/commands';

export const logoutCommandSchema = z
  .object({
    refreshToken: z.string().min(20),
  })
  .strict();

export type LogoutCommandProps = z.infer<typeof logoutCommandSchema>;

export class LogoutCommand extends BaseCommand<LogoutCommandProps> {
  constructor(rawInput: unknown) {
    super(logoutCommandSchema, rawInput);
  }
}
