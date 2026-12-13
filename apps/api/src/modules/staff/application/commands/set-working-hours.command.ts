import { z } from 'zod';
import { BaseCommand } from '../../../../shared/application/commands';

const HHMM_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

const workingHourEntrySchema = z
  .object({
    weekday: z.number().int().min(0).max(6),
    startTime: z.string().regex(HHMM_REGEX, 'Use o formato HH:MM.'),
    endTime: z.string().regex(HHMM_REGEX, 'Use o formato HH:MM.'),
    breakStart: z
      .string()
      .regex(HHMM_REGEX, 'Use o formato HH:MM.')
      .nullable()
      .optional()
      .default(null),
    breakEnd: z
      .string()
      .regex(HHMM_REGEX, 'Use o formato HH:MM.')
      .nullable()
      .optional()
      .default(null),
  })
  .strict()
  .superRefine((entry, ctx) => {
    if (entry.startTime >= entry.endTime) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'startTime deve ser anterior a endTime.',
        path: ['endTime'],
      });
    }

    const hasBreakStart = entry.breakStart !== null;
    const hasBreakEnd = entry.breakEnd !== null;
    if (hasBreakStart !== hasBreakEnd) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Informe breakStart e breakEnd juntos.',
        path: ['breakEnd'],
      });
      return;
    }

    if (entry.breakStart && entry.breakEnd) {
      if (entry.breakStart >= entry.breakEnd) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'breakStart deve ser anterior a breakEnd.',
          path: ['breakEnd'],
        });
      }
      if (
        entry.breakStart <= entry.startTime ||
        entry.breakEnd >= entry.endTime
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'O intervalo deve estar dentro do expediente.',
          path: ['breakStart'],
        });
      }
    }
  });

export const setWorkingHoursCommandSchema = z
  .object({
    days: z.array(workingHourEntrySchema).max(7),
  })
  .strict()
  .refine(
    (data) => {
      const weekdays = data.days.map((d) => d.weekday);
      return new Set(weekdays).size === weekdays.length;
    },
    {
      message: 'Não informe o mesmo dia da semana (weekday) duplicado.',
      path: ['days'],
    },
  );

export type SetWorkingHoursCommandProps = z.infer<
  typeof setWorkingHoursCommandSchema
>;

export class SetWorkingHoursCommand extends BaseCommand<SetWorkingHoursCommandProps> {
  constructor(rawInput: unknown) {
    super(setWorkingHoursCommandSchema, rawInput);
  }
}
