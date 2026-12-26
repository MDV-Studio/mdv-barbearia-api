import {
  AppointmentFinancialStatus,
  PaymentStatus,
  ReconciliationStatus,
} from '@mdv-barbearia-api/shared';
import type { PaymentRecord } from '../entities';

export interface RecomputedFinancialState {
  readonly paidTotalCents: number;
  readonly remainingCents: number;
  readonly financialStatus: AppointmentFinancialStatus;
}

export function recomputeAppointmentFinancialState(
  totalNetCents: number,
  payments: readonly PaymentRecord[],
): RecomputedFinancialState {
  let effectivePaidCents = 0;
  let refundedCents = 0;
  let hasPendingReview = false;

  for (const payment of payments) {
    if (
      payment.status === PaymentStatus.REFUNDED ||
      payment.status === PaymentStatus.PARTIALLY_REFUNDED
    ) {
      refundedCents += payment.grossCents;
      continue;
    }

    if (payment.status !== PaymentStatus.PAID) {
      continue;
    }

    if (payment.reconciliationStatus === ReconciliationStatus.DIVERGENT) {
      continue;
    }

    effectivePaidCents += payment.grossCents;
    if (payment.reconciliationStatus === ReconciliationStatus.PENDING_REVIEW) {
      hasPendingReview = true;
    }
  }

  const remainingCents = Math.max(0, totalNetCents - effectivePaidCents);

  if (effectivePaidCents === 0) {
    return {
      paidTotalCents: 0,
      remainingCents,
      financialStatus:
        refundedCents > 0
          ? AppointmentFinancialStatus.REFUNDED
          : AppointmentFinancialStatus.UNPAID,
    };
  }

  if (effectivePaidCents >= totalNetCents) {
    return {
      paidTotalCents: effectivePaidCents,
      remainingCents: 0,
      financialStatus: hasPendingReview
        ? AppointmentFinancialStatus.PENDING_REVIEW
        : AppointmentFinancialStatus.PAID,
    };
  }

  if (refundedCents > 0) {
    return {
      paidTotalCents: effectivePaidCents,
      remainingCents,
      financialStatus: AppointmentFinancialStatus.PARTIALLY_REFUNDED,
    };
  }

  return {
    paidTotalCents: effectivePaidCents,
    remainingCents,
    financialStatus: hasPendingReview
      ? AppointmentFinancialStatus.PENDING_REVIEW
      : AppointmentFinancialStatus.PARTIALLY_PAID,
  };
}
