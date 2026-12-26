import type { PaymentMethod, PosIntegrationMode } from '@mdv-barbearia-api/shared';

export interface PosFeeRule {
  readonly id: string;
  readonly tenantId: string;
  readonly posTerminalId: string;
  readonly method: PaymentMethod;
  readonly installments: number;
  readonly feePercent: number;
  readonly fixedFeeCents: number;
  readonly settlementDays: number;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface PosTerminal {
  readonly id: string;
  readonly tenantId: string;
  readonly name: string;
  readonly acquirer: string;
  readonly integrationMode: PosIntegrationMode;
  readonly providerKey: string | null;
  readonly externalTerminalId: string | null;
  readonly serialNumber: string | null;
  readonly active: boolean;
  readonly feeRules: readonly PosFeeRule[];
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export type PixKeyType = 'cnpj' | 'cpf' | 'email' | 'phone' | 'random';

export interface ExternalBankAccount {
  readonly id: string;
  readonly tenantId: string;
  readonly label: string;
  readonly bankName: string;
  readonly pixKeyType: PixKeyType;
  readonly pixKeyMasked: string;
  readonly pixKeyEncrypted: string | null;
  readonly beneficiaryName: string | null;
  readonly beneficiaryCity: string | null;
  readonly active: boolean;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}
