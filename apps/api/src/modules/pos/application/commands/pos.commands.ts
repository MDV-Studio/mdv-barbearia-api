import { PaymentMethod } from '@mdv-barbearia-api/shared';
import { z } from 'zod';
import { BaseCommand } from '../../../../shared/application/commands';

export const createPosTerminalCommandSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    acquirer: z.string().trim().min(2).max(80),
    serialNumber: z.string().trim().max(80).nullable().optional().default(null),
    active: z.boolean().optional().default(true),
  })
  .strict();

export type CreatePosTerminalCommandProps = z.infer<
  typeof createPosTerminalCommandSchema
>;

export class CreatePosTerminalCommand extends BaseCommand<CreatePosTerminalCommandProps> {
  constructor(rawInput: unknown) {
    super(createPosTerminalCommandSchema, rawInput);
  }
}

export const updatePosTerminalCommandSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    acquirer: z.string().trim().min(2).max(80).optional(),
    serialNumber: z.string().trim().max(80).nullable().optional(),
    active: z.boolean().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Informe ao menos um campo para atualizar a maquineta.',
  });

export type UpdatePosTerminalCommandProps = z.infer<
  typeof updatePosTerminalCommandSchema
>;

export class UpdatePosTerminalCommand extends BaseCommand<UpdatePosTerminalCommandProps> {
  constructor(rawInput: unknown) {
    super(updatePosTerminalCommandSchema, rawInput);
  }
}

const posFeeRuleInputSchema = z
  .object({
    method: z.enum([
      PaymentMethod.DEBIT_CARD,
      PaymentMethod.CREDIT_CARD,
      PaymentMethod.PIX,
    ]),
    installments: z.number().int().min(1).max(12),
    feePercent: z.number().min(0).max(30),
    fixedFeeCents: z.number().int().min(0).max(100000).optional().default(0),
    settlementDays: z.number().int().min(0).max(365).optional().default(1),
  })
  .strict()
  .refine(
    (rule) =>
      rule.method === PaymentMethod.CREDIT_CARD || rule.installments === 1,
    {
      message: 'Apenas crédito aceita parcelamento acima de 1x.',
      path: ['installments'],
    },
  );

export const setPosFeeRulesCommandSchema = z
  .object({
    rules: z.array(posFeeRuleInputSchema).max(36),
  })
  .strict()
  .superRefine((data, ctx) => {
    const seen = new Set<string>();
    data.rules.forEach((rule, index) => {
      const key = `${rule.method}:${rule.installments}`;
      if (seen.has(key)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Regra duplicada para o mesmo método e número de parcelas.',
          path: ['rules', index],
        });
      }
      seen.add(key);
    });
  });

export type SetPosFeeRulesCommandProps = z.infer<
  typeof setPosFeeRulesCommandSchema
>;

export class SetPosFeeRulesCommand extends BaseCommand<SetPosFeeRulesCommandProps> {
  constructor(rawInput: unknown) {
    super(setPosFeeRulesCommandSchema, rawInput);
  }
}

const pixKeyTypeSchema = z.enum(['cnpj', 'cpf', 'email', 'phone', 'random']);

export const createExternalBankAccountCommandSchema = z
  .object({
    label: z.string().trim().min(2).max(100),
    bankName: z.string().trim().min(2).max(80),
    pixKeyType: pixKeyTypeSchema,
    pixKey: z.string().trim().min(3).max(140).nullable().optional().default(null),
    pixKeyMasked: z.string().trim().min(3).max(120).optional(),
    beneficiaryName: z.string().trim().max(80).nullable().optional().default(null),
    beneficiaryCity: z.string().trim().max(60).nullable().optional().default(null),
    active: z.boolean().optional().default(true),
  })
  .strict()
  .refine((data) => Boolean(data.pixKey) || Boolean(data.pixKeyMasked), {
    message: 'Informe a chave Pix (pixKey) ou a chave mascarada (pixKeyMasked).',
    path: ['pixKey'],
  });

export type CreateExternalBankAccountCommandProps = z.infer<
  typeof createExternalBankAccountCommandSchema
>;

export class CreateExternalBankAccountCommand extends BaseCommand<CreateExternalBankAccountCommandProps> {
  constructor(rawInput: unknown) {
    super(createExternalBankAccountCommandSchema, rawInput);
  }
}

export const updateExternalBankAccountCommandSchema = z
  .object({
    label: z.string().trim().min(2).max(100).optional(),
    bankName: z.string().trim().min(2).max(80).optional(),
    pixKeyType: pixKeyTypeSchema.optional(),
    pixKey: z.string().trim().min(3).max(140).nullable().optional(),
    pixKeyMasked: z.string().trim().min(3).max(120).optional(),
    beneficiaryName: z.string().trim().max(80).nullable().optional(),
    beneficiaryCity: z.string().trim().max(60).nullable().optional(),
    active: z.boolean().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Informe ao menos um campo para atualizar a conta externa.',
  });

export type UpdateExternalBankAccountCommandProps = z.infer<
  typeof updateExternalBankAccountCommandSchema
>;

export class UpdateExternalBankAccountCommand extends BaseCommand<UpdateExternalBankAccountCommandProps> {
  constructor(rawInput: unknown) {
    super(updateExternalBankAccountCommandSchema, rawInput);
  }
}

export const generateStaticPixPayloadCommandSchema = z
  .object({
    amountCents: z.number().int().min(1).max(100000000),
    reference: z.string().trim().max(40).optional(),
  })
  .strict();

export type GenerateStaticPixPayloadCommandProps = z.infer<
  typeof generateStaticPixPayloadCommandSchema
>;

export class GenerateStaticPixPayloadCommand extends BaseCommand<GenerateStaticPixPayloadCommandProps> {
  constructor(rawInput: unknown) {
    super(generateStaticPixPayloadCommandSchema, rawInput);
  }
}
