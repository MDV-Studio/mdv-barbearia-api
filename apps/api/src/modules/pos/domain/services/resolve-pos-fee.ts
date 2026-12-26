import {
  calculateEstimatedFeeCents,
  FeeSource,
  type PaymentMethod,
} from '@mdv-barbearia-api/shared';
import type { PosFeeRule } from '../entities';

export interface PosFeeCalculationResult {
  readonly feeCents: number;
  readonly netCents: number;
  readonly feeSource: FeeSource;
  readonly settlementDays: number | null;
}

export function resolvePosFee(input: {
  grossCents: number;
  method: PaymentMethod;
  installments: number;
  rules: readonly PosFeeRule[];
  providerActualFeeCents?: number | null;
}): PosFeeCalculationResult {
  if (
    input.providerActualFeeCents !== undefined &&
    input.providerActualFeeCents !== null
  ) {
    const feeCents = Math.min(input.grossCents, Math.max(0, input.providerActualFeeCents));
    return {
      feeCents,
      netCents: input.grossCents - feeCents,
      feeSource: FeeSource.PROVIDER_ACTUAL,
      settlementDays: null,
    };
  }

  const matched = input.rules.find(
    (rule) =>
      rule.method === input.method && rule.installments === input.installments,
  );

  if (!matched) {
    return {
      feeCents: 0,
      netCents: input.grossCents,
      feeSource: FeeSource.NONE,
      settlementDays: null,
    };
  }

  const feeCents = calculateEstimatedFeeCents(
    input.grossCents,
    matched.feePercent,
    matched.fixedFeeCents,
  );

  return {
    feeCents,
    netCents: input.grossCents - feeCents,
    feeSource: FeeSource.ESTIMATED_PROFILE,
    settlementDays: matched.settlementDays,
  };
}
