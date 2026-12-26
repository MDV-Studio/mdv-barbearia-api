import type { PaymentMethod, PosIntegrationMode } from '@mdv-barbearia-api/shared';
import type {
  ExternalBankAccount,
  PixKeyType,
  PosFeeRule,
  PosTerminal,
} from '../entities';

export const POS_TERMINAL_REPOSITORY = Symbol('POS_TERMINAL_REPOSITORY');
export const EXTERNAL_BANK_ACCOUNT_REPOSITORY = Symbol(
  'EXTERNAL_BANK_ACCOUNT_REPOSITORY',
);

export interface CreatePosTerminalRecordInput {
  readonly tenantId: string;
  readonly name: string;
  readonly acquirer: string;
  readonly integrationMode: PosIntegrationMode;
  readonly serialNumber: string | null;
  readonly active: boolean;
}

export interface UpdatePosTerminalRecordInput {
  readonly name?: string;
  readonly acquirer?: string;
  readonly serialNumber?: string | null;
  readonly active?: boolean;
}

export interface UpsertPosFeeRuleRecordInput {
  readonly method: PaymentMethod;
  readonly installments: number;
  readonly feePercent: number;
  readonly fixedFeeCents: number;
  readonly settlementDays: number;
}

export interface PosTerminalRepository {
  findAll(tenantId: string, includeInactive: boolean): Promise<PosTerminal[]>;
  findById(tenantId: string, terminalId: string): Promise<PosTerminal | null>;
  create(input: CreatePosTerminalRecordInput): Promise<PosTerminal>;
  update(
    tenantId: string,
    terminalId: string,
    input: UpdatePosTerminalRecordInput,
  ): Promise<PosTerminal>;
  replaceFeeRules(
    tenantId: string,
    terminalId: string,
    rules: readonly UpsertPosFeeRuleRecordInput[],
  ): Promise<PosFeeRule[]>;
}

export interface CreateExternalBankAccountRecordInput {
  readonly tenantId: string;
  readonly label: string;
  readonly bankName: string;
  readonly pixKeyType: PixKeyType;
  readonly pixKeyMasked: string;
  readonly pixKeyEncrypted: string | null;
  readonly beneficiaryName: string | null;
  readonly beneficiaryCity: string | null;
  readonly active: boolean;
}

export interface UpdateExternalBankAccountRecordInput {
  readonly label?: string;
  readonly bankName?: string;
  readonly pixKeyType?: PixKeyType;
  readonly pixKeyMasked?: string;
  readonly pixKeyEncrypted?: string | null;
  readonly beneficiaryName?: string | null;
  readonly beneficiaryCity?: string | null;
  readonly active?: boolean;
}

export interface ExternalBankAccountRepository {
  findAll(
    tenantId: string,
    includeInactive: boolean,
  ): Promise<ExternalBankAccount[]>;
  findById(
    tenantId: string,
    accountId: string,
  ): Promise<ExternalBankAccount | null>;
  create(
    input: CreateExternalBankAccountRecordInput,
  ): Promise<ExternalBankAccount>;
  update(
    tenantId: string,
    accountId: string,
    input: UpdateExternalBankAccountRecordInput,
  ): Promise<ExternalBankAccount>;
}
