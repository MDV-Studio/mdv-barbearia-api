import { z } from 'zod';
import { BaseCommand } from '../../../../shared/application/commands';

export const refreshSessionCommandSchema = z
  .object({
    refreshToken: z.string().min(20),
  })
  .strict();

export type RefreshSessionCommandProps = z.infer<
  typeof refreshSessionCommandSchema
>;

export class RefreshSessionCommand extends BaseCommand<RefreshSessionCommandProps> {
  constructor(rawInput: unknown) {
    super(refreshSessionCommandSchema, rawInput);
  }
}
