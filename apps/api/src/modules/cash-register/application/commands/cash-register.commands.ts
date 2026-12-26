import { CashMovementType } from '@mdv-barbearia-api/shared';
import { z } from 'zod';
import { BaseCommand } from '../../../../shared/application/commands';

export const openCashSessionCommandSchema = z
  .object({
    openingFloatCents: z.number().int().min(0).max(100000000),
    notes: z.string().trim().max(500).nullable().optional().default(null),
  })
  .strict();

export type OpenCashSessionCommandProps = z.infer<
  typeof openCashSessionCommandSchema
>;

export class OpenCashSessionCommand extends BaseCommand<OpenCashSessionCommandProps> {
  constructor(rawInput: unknown) {
    super(openCashSessionCommandSchema, rawInput);
  }
}

export const recordCashMovementCommandSchema = z
  .object({
    type: z.enum([CashMovementType.SUPPLY, CashMovementType.WITHDRAWAL]),
    amountCents: z.number().int().min(1).max(100000000),
    reason: z.string().trim().min(3).max(300),
  })
  .strict();

export type RecordCashMovementCommandProps = z.infer<
  typeof recordCashMovementCommandSchema
>;

export class RecordCashMovementCommand extends BaseCommand<RecordCashMovementCommandProps> {
  constructor(rawInput: unknown) {
    super(recordCashMovementCommandSchema, rawInput);
  }
}

export const closeCashSessionCommandSchema = z
  .object({
    countedCashCents: z.number().int().min(0).max(100000000),
    notes: z.string().trim().max(500).nullable().optional().default(null),
  })
  .strict();

export type CloseCashSessionCommandProps = z.infer<
  typeof closeCashSessionCommandSchema
>;

export class CloseCashSessionCommand extends BaseCommand<CloseCashSessionCommandProps> {
  constructor(rawInput: unknown) {
    super(closeCashSessionCommandSchema, rawInput);
  }
}
