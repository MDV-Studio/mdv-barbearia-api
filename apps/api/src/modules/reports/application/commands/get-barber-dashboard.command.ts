import { z } from 'zod';
import { BaseCommand } from '../../../../shared/application/commands';
import { ReportPeriod } from '../../domain/enums';

export const getBarberDashboardCommandSchema = z
  .object({
    period: z
      .enum([
        ReportPeriod.DAY,
        ReportPeriod.MONTH,
        ReportPeriod.SEMESTER,
        ReportPeriod.YEAR,
      ])
      .optional()
      .default(ReportPeriod.MONTH),
    professionalId: z.string().uuid().optional(),
    refresh: z
      .union([z.boolean(), z.enum(['true', 'false'])])
      .optional()
      .transform((value) => value === true || value === 'true')
      .default(false),
  })
  .strict();

export type GetBarberDashboardCommandProps = z.infer<
  typeof getBarberDashboardCommandSchema
>;

export class GetBarberDashboardCommand extends BaseCommand<GetBarberDashboardCommandProps> {
  constructor(rawInput: unknown) {
    super(getBarberDashboardCommandSchema, rawInput);
  }
}
