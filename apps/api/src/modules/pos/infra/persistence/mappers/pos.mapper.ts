import type {
  PaymentMethod,
  PosIntegrationMode,
} from '@mdv-barbearia-api/shared';
import type {
  ExternalBankAccount as PrismaExternalBankAccount,
  PosFeeRule as PrismaPosFeeRule,
  PosTerminal as PrismaPosTerminal,
} from '@prisma/client';
import type {
  ExternalBankAccount,
  PixKeyType,
  PosFeeRule,
  PosTerminal,
} from '../../../domain/entities';

export type PrismaPosTerminalWithRules = PrismaPosTerminal & {
  feeRules: PrismaPosFeeRule[];
};

export class PosMapper {
  static feeRuleToDomain(row: PrismaPosFeeRule): PosFeeRule {
    return {
      id: row.id,
      tenantId: row.tenantId,
      posTerminalId: row.posTerminalId,
      method: row.method as PaymentMethod,
      installments: row.installments,
      feePercent: Number(row.feePercent),
      fixedFeeCents: row.fixedFeeCents,
      settlementDays: row.settlementDays,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  static terminalToDomain(row: PrismaPosTerminalWithRules): PosTerminal {
    return {
      id: row.id,
      tenantId: row.tenantId,
      name: row.name,
      acquirer: row.acquirer,
      integrationMode: row.integrationMode as PosIntegrationMode,
      providerKey: row.providerKey,
      externalTerminalId: row.externalTerminalId,
      serialNumber: row.serialNumber,
      active: row.active,
      feeRules: row.feeRules.map((rule) => PosMapper.feeRuleToDomain(rule)),
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  static externalAccountToDomain(
    row: PrismaExternalBankAccount,
  ): ExternalBankAccount {
    return {
      id: row.id,
      tenantId: row.tenantId,
      label: row.label,
      bankName: row.bankName,
      pixKeyType: row.pixKeyType as PixKeyType,
      pixKeyMasked: row.pixKeyMasked,
      pixKeyEncrypted: row.pixKeyEncrypted,
      beneficiaryName: row.beneficiaryName,
      beneficiaryCity: row.beneficiaryCity,
      active: row.active,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }
}
