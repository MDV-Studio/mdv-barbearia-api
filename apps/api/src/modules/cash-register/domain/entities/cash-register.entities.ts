import type {
  CashMovementType,
  CashSessionStatus,
  PaymentChannel,
  PaymentMethod,
  PaymentStatus,
  ReconciliationStatus,
} from '@mdv-barbearia-api/shared';

export interface CashMovement {
  readonly id: string;
  readonly tenantId: string;
  readonly cashSessionId: string;
  readonly userId: string;
  readonly type: CashMovementType;
  readonly amountCents: number;
  readonly reason: string;
  readonly paymentId: string | null;
  readonly createdAt: Date;
}

export interface CashSessionChannelSummary {
  readonly channel: PaymentChannel;
  readonly totalGrossCents: number;
  readonly count: number;
}

export interface CashSessionTerminalSummary {
  readonly posTerminalId: string;
  readonly name: string;
  readonly totalGrossCents: number;
  readonly count: number;
}

export interface CashSessionExternalAccountSummary {
  readonly externalAccountId: string;
  readonly label: string;
  readonly totalGrossCents: number;
  readonly count: number;
  readonly pendingReviewCount: number;
}

export interface CashSessionSummarySnapshot {
  readonly openingFloatCents: number;
  readonly cashPaymentsCents: number;
  readonly suppliesCents: number;
  readonly withdrawalsCents: number;
  readonly cashRefundsCents: number;
  readonly expectedCashCents: number;
  readonly byChannel: readonly CashSessionChannelSummary[];
  readonly byTerminal: readonly CashSessionTerminalSummary[];
  readonly byExternalAccount: readonly CashSessionExternalAccountSummary[];
  readonly pendingReviewCount: number;
  readonly pendingReviewCents: number;
  readonly onlinePrepaidAttendedCents: number;
}

export interface CashSession {
  readonly id: string;
  readonly tenantId: string;
  readonly openedByUserId: string;
  readonly closedByUserId: string | null;
  readonly status: CashSessionStatus;
  readonly openedAt: Date;
  readonly closedAt: Date | null;
  readonly openingFloatCents: number;
  readonly expectedCashCents: number | null;
  readonly countedCashCents: number | null;
  readonly cashDifferenceCents: number | null;
  readonly summarySnapshot: CashSessionSummarySnapshot | null;
  readonly notes: string | null;
  readonly movements: readonly CashMovement[];
}

export interface CashSessionPaymentRecord {
  readonly id: string;
  readonly method: PaymentMethod;
  readonly channel: PaymentChannel;
  readonly status: PaymentStatus;
  readonly reconciliationStatus: ReconciliationStatus;
  readonly grossCents: number;
  readonly posTerminalId: string | null;
  readonly posTerminalName: string | null;
  readonly externalAccountId: string | null;
  readonly externalAccountLabel: string | null;
}
