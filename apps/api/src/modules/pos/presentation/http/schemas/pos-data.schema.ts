import { PaymentMethod, PosIntegrationMode } from '@mdv-barbearia-api/shared';
import { z } from 'zod';

export const posFeeRuleDataSchema = z.object({
  id: z.string().uuid(),
  posTerminalId: z.string().uuid(),
  method: z.nativeEnum(PaymentMethod),
  installments: z.number().int().min(1).max(12),
  feePercent: z.number(),
  fixedFeeCents: z.number().int().min(0),
  settlementDays: z.number().int().min(0),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type PosFeeRuleData = z.infer<typeof posFeeRuleDataSchema>;

export const posTerminalDataSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  name: z.string(),
  acquirer: z.string(),
  integrationMode: z.nativeEnum(PosIntegrationMode),
  providerKey: z.string().nullable(),
  externalTerminalId: z.string().nullable(),
  serialNumber: z.string().nullable(),
  active: z.boolean(),
  feeRules: z.array(posFeeRuleDataSchema),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type PosTerminalData = z.infer<typeof posTerminalDataSchema>;

export const posTerminalsListDataSchema = z.object({
  items: z.array(posTerminalDataSchema),
  total: z.number().int().min(0),
});

export type PosTerminalsListData = z.infer<typeof posTerminalsListDataSchema>;

export const posFeeRulesListDataSchema = z.object({
  items: z.array(posFeeRuleDataSchema),
  total: z.number().int().min(0),
});

export type PosFeeRulesListData = z.infer<typeof posFeeRulesListDataSchema>;

export const externalBankAccountDataSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  label: z.string(),
  bankName: z.string(),
  pixKeyType: z.enum(['cnpj', 'cpf', 'email', 'phone', 'random']),
  pixKeyMasked: z.string(),
  beneficiaryName: z.string().nullable(),
  beneficiaryCity: z.string().nullable(),
  hasQrCode: z.boolean(),
  active: z.boolean(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type ExternalBankAccountData = z.infer<
  typeof externalBankAccountDataSchema
>;

export const externalBankAccountsListDataSchema = z.object({
  items: z.array(externalBankAccountDataSchema),
  total: z.number().int().min(0),
});

export type ExternalBankAccountsListData = z.infer<
  typeof externalBankAccountsListDataSchema
>;

export const staticPixQrPayloadDataSchema = z.object({
  accountId: z.string().uuid(),
  label: z.string(),
  bankName: z.string(),
  beneficiaryName: z.string(),
  pixKeyMasked: z.string(),
  amountCents: z.number().int().positive(),
  brCode: z.string(),
  qrCodeDataUrl: z.string(),
});

export type StaticPixQrPayloadData = z.infer<
  typeof staticPixQrPayloadDataSchema
>;
