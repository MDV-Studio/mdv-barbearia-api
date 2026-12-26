import { z } from 'zod';
import { BaseCommand } from '../../../../shared/application/commands';

export const updateBotSettingsCommandSchema = z
  .object({
    botEnabled: z.boolean(),
  })
  .strict();

export type UpdateBotSettingsCommandProps = z.infer<
  typeof updateBotSettingsCommandSchema
>;

export class UpdateBotSettingsCommand extends BaseCommand<UpdateBotSettingsCommandProps> {
  constructor(rawInput: unknown) {
    super(updateBotSettingsCommandSchema, rawInput);
  }
}
