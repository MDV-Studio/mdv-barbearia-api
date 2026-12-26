import {
  CashMovementType,
  PaymentChannel,
  PaymentStatus,
  ReconciliationStatus,
} from '@mdv-barbearia-api/shared';
import type {
  CashMovement,
  CashSessionChannelSummary,
  CashSessionExternalAccountSummary,
  CashSessionPaymentRecord,
  CashSessionSummarySnapshot,
  CashSessionTerminalSummary,
} from '../entities';

export function computeCashSessionSummary(input: {
  openingFloatCents: number;
  movements: readonly CashMovement[];
  payments: readonly CashSessionPaymentRecord[];
  onlinePrepaidAttendedCents?: number;
}): CashSessionSummarySnapshot {
  let suppliesCents = 0;
  let withdrawalsCents = 0;
  let cashRefundsCents = 0;

  for (const movement of input.movements) {
    if (movement.type === CashMovementType.SUPPLY) {
      suppliesCents += movement.amountCents;
    } else if (movement.type === CashMovementType.WITHDRAWAL) {
      withdrawalsCents += movement.amountCents;
    } else if (movement.type === CashMovementType.CASH_OUT_REFUND) {
      cashRefundsCents += movement.amountCents;
    }
  }

  let cashPaymentsCents = 0;
  let pendingReviewCount = 0;
  let pendingReviewCents = 0;

  const channelMap = new Map<PaymentChannel, { totalGrossCents: number; count: number }>();
  const terminalMap = new Map<string, { name: string; totalGrossCents: number; count: number }>();
  const externalAccountMap = new Map<
    string,
    { label: string; totalGrossCents: number; count: number; pendingReviewCount: number }
  >();

  for (const payment of input.payments) {
    if (payment.status !== PaymentStatus.PAID) {
      continue;
    }
    if (payment.reconciliationStatus === ReconciliationStatus.DIVERGENT) {
      continue;
    }

    if (payment.channel === PaymentChannel.CASH_REGISTER) {
      cashPaymentsCents += payment.grossCents;
    }

    if (payment.reconciliationStatus === ReconciliationStatus.PENDING_REVIEW) {
      pendingReviewCount += 1;
      pendingReviewCents += payment.grossCents;
    }

    const ch = channelMap.get(payment.channel) ?? { totalGrossCents: 0, count: 0 };
    ch.totalGrossCents += payment.grossCents;
    ch.count += 1;
    channelMap.set(payment.channel, ch);

    if (payment.posTerminalId) {
      const term = terminalMap.get(payment.posTerminalId) ?? {
        name: payment.posTerminalName ?? 'Maquineta',
        totalGrossCents: 0,
        count: 0,
      };
      term.totalGrossCents += payment.grossCents;
      term.count += 1;
      terminalMap.set(payment.posTerminalId, term);
    }

    if (payment.externalAccountId) {
      const acc = externalAccountMap.get(payment.externalAccountId) ?? {
        label: payment.externalAccountLabel ?? 'Conta Externa',
        totalGrossCents: 0,
        count: 0,
        pendingReviewCount: 0,
      };
      acc.totalGrossCents += payment.grossCents;
      acc.count += 1;
      if (payment.reconciliationStatus === ReconciliationStatus.PENDING_REVIEW) {
        acc.pendingReviewCount += 1;
      }
      externalAccountMap.set(payment.externalAccountId, acc);
    }
  }

  const expectedCashCents =
    input.openingFloatCents +
    cashPaymentsCents +
    suppliesCents -
    withdrawalsCents -
    cashRefundsCents;

  const byChannel: CashSessionChannelSummary[] = [...channelMap.entries()].map(
    ([channel, stats]) => ({
      channel,
      totalGrossCents: stats.totalGrossCents,
      count: stats.count,
    }),
  );

  const byTerminal: CashSessionTerminalSummary[] = [...terminalMap.entries()].map(
    ([posTerminalId, stats]) => ({
      posTerminalId,
      name: stats.name,
      totalGrossCents: stats.totalGrossCents,
      count: stats.count,
    }),
  );

  const byExternalAccount: CashSessionExternalAccountSummary[] = [
    ...externalAccountMap.entries(),
  ].map(([externalAccountId, stats]) => ({
    externalAccountId,
    label: stats.label,
    totalGrossCents: stats.totalGrossCents,
    count: stats.count,
    pendingReviewCount: stats.pendingReviewCount,
  }));

  return {
    openingFloatCents: input.openingFloatCents,
    cashPaymentsCents,
    suppliesCents,
    withdrawalsCents,
    cashRefundsCents,
    expectedCashCents,
    byChannel,
    byTerminal,
    byExternalAccount,
    pendingReviewCount,
    pendingReviewCents,
    onlinePrepaidAttendedCents: input.onlinePrepaidAttendedCents ?? 0,
  };
}
